import { join } from "node:path";

import type { CheckCloseOut } from "#scripts/incident_workflow_pkg/application/check_close_out.ts";
import type { CheckDiagnosticRegisters } from "#scripts/incident_workflow_pkg/application/check_diagnostic_registers.ts";
import type { CheckPreClose } from "#scripts/incident_workflow_pkg/application/check_pre_close.ts";
import type { CheckWorkingAnalysis } from "#scripts/incident_workflow_pkg/application/check_working_analysis.ts";
import type { ReadStateHeader } from "#scripts/incident_workflow_pkg/application/read_state_header.ts";
import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import { STATE_FILE, STEP_FILES, STEP_NAMES } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
import type { ValidatorArguments } from "#scripts/incident_workflow_pkg/infrastructure/arguments.ts";

/** The operations the validator channel delegates to. */
export interface ValidatorOperations {
	readonly readStateHeader: ReadStateHeader;
	readonly checkWorkingAnalysis: CheckWorkingAnalysis;
	readonly checkPreClose: CheckPreClose;
	readonly checkCloseOut: CheckCloseOut;
	readonly checkDiagnosticRegisters: CheckDiagnosticRegisters;
}

/** An operating-system failure raised at the filesystem boundary. */
function isFilesystemError(error: unknown): error is Error & { code: unknown } {
	return error instanceof Error && "code" in error && "syscall" in error;
}

function writeFindings(findings: { readonly violations: readonly string[]; readonly warnings: string[] }): boolean {
	for (const warning of findings.warnings) console.error(`WARN: ${warning}`);
	for (const violation of findings.violations) console.error(violation);
	return findings.violations.length === 0;
}

export function runValidator(args: ValidatorArguments, operations: ValidatorOperations): number {
	const diagnostics = join(args.repoRoot, "incidents", "diagnostics");
	const registerPaths = {
		baselineSymptomsPath: join(args.repoRoot, ".aicore", "core", "knowledge", "diagnostics", "symptoms.md"),
		localSymptomsPath: join(diagnostics, "symptoms.md"),
		localProblemsPath: join(diagnostics, "problems.md"),
	};
	/** Report a ticket set's findings behind those of the diagnostic registers. */
	const finishTicket = (
		findings: { readonly violations: readonly string[]; readonly warnings: string[] },
		ticketFileName: string | undefined,
	): number => {
		const known = operations.checkDiagnosticRegisters.execute(registerPaths);
		const violations = [...known.violations, ...findings.violations];
		if (!writeFindings({ violations, warnings: findings.warnings })) return 1;
		console.log(`ok  ${args.mode.kind}: ${args.analysisDir}  (${ticketFileName})`);
		return 0;
	};

	if (args.mode.kind === "pre-close") {
		let checked;
		try {
			checked = operations.checkPreClose.execute(args.analysisDir, registerPaths.localProblemsPath);
		} catch (error) {
			if (!isFilesystemError(error)) throw error;
			console.error(`PRE-CLOSE-IO: ${error.message}`);
			return 1;
		}
		return finishTicket(checked, checked.ticketFileName);
	}

	if (args.mode.kind === "close-out") {
		const { outcome, ticketFileName } = operations.checkCloseOut.execute(
			args.analysisDir,
			registerPaths.localProblemsPath,
		);
		if (outcome.kind === "skipped") {
			console.error(`CLOSE-SKIPPED: ${outcome.reason} at ${args.analysisDir}`);
			return 2;
		}
		return finishTicket(outcome, ticketFileName);
	}

	let header: ParsedRecord<AnalysisHeader>;
	try {
		header = operations.readStateHeader.execute(join(args.analysisDir, STATE_FILE));
	} catch (error) {
		if (!isFilesystemError(error)) throw error;
		console.error(`HEADER-ERROR: ${error.message}`);
		return 1;
	}
	if ("error" in header) {
		console.error(`HEADER-ERROR: ${header.error}`);
		return 1;
	}
	const checked = operations.checkWorkingAnalysis.execute(args.mode, header.value, args.analysisDir);
	if (!writeFindings(checked)) return 1;
	if (args.mode.kind === "scaffold") {
		console.log(`ok  scaffold: ${args.analysisDir}`);
		return 0;
	}
	if (args.mode.kind === "step") {
		const filename = STEP_FILES[STEP_NAMES.indexOf(args.mode.step)];
		console.log(`ok  step ${args.mode.step} (${filename})  [analysis: ${args.analysisDir}]`);
		return 0;
	}
	console.log(`\nAnalysis: ${args.analysisDir}  Phase: ${header.value.Phase}\n`);
	console.log(`${"Analysis file".padEnd(35)} Status`);
	console.log("-".repeat(45));
	for (const { name, present } of checked.analysisFiles) {
		console.log(`  ${name.padEnd(33)} ${present ? "ok" : "absent (not yet written)"}`);
	}
	console.log();
	return 0;
}
