import { basename } from "node:path";

import { CheckCloseOut } from "#scripts/incident_workflow_pkg/application/check_close_out.ts";
import { CheckDiagnosticRegisters } from "#scripts/incident_workflow_pkg/application/check_diagnostic_registers.ts";
import { CheckPreClose } from "#scripts/incident_workflow_pkg/application/check_pre_close.ts";
import { CheckWorkingAnalysis } from "#scripts/incident_workflow_pkg/application/check_working_analysis.ts";
import { ReadStateHeader } from "#scripts/incident_workflow_pkg/application/read_state_header.ts";
import { ReadTicketSet } from "#scripts/incident_workflow_pkg/application/read_ticket_set.ts";
import { ValidateAnalysis } from "#scripts/incident_workflow_pkg/application/validate_analysis.ts";
import { ValidateCloseOut } from "#scripts/incident_workflow_pkg/application/validate_close_out.ts";
import { ValidateDiagnosticKnowledge } from "#scripts/incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import { ValidatePreClose } from "#scripts/incident_workflow_pkg/application/validate_pre_close.ts";
import { ValidateScaffold } from "#scripts/incident_workflow_pkg/application/validate_scaffold.ts";
import { ValidateStep } from "#scripts/incident_workflow_pkg/application/validate_step.ts";
import { runValidator } from "#scripts/incident_workflow_pkg/entry.ts";
import type { ValidatorOperations } from "#scripts/incident_workflow_pkg/entry.ts";
import { parseArguments } from "#scripts/incident_workflow_pkg/infrastructure/arguments.ts";
import { Filesystem } from "#scripts/incident_workflow_pkg/infrastructure/filesystem.ts";
import { parseStateHeader, parseTicketRecord } from "#scripts/incident_workflow_pkg/infrastructure/records.ts";
import { TicketFilesystem } from "#scripts/incident_workflow_pkg/infrastructure/ticket_filesystem.ts";

function composeOperations(): ValidatorOperations {
	const files = new Filesystem();
	const records = { parseStateHeader, parseTicketRecord };
	const readTicketSet = new ReadTicketSet(new TicketFilesystem());
	const checkRegisters = new CheckDiagnosticRegisters(files, new ValidateDiagnosticKnowledge());
	const clock = () => new Date();
	return {
		readStateHeader: new ReadStateHeader(files, records),
		checkWorkingAnalysis: new CheckWorkingAnalysis(
			files,
			new ValidateAnalysis(clock),
			new ValidateScaffold(clock),
			new ValidateStep(clock),
		),
		checkPreClose: new CheckPreClose(readTicketSet, checkRegisters, files, records, new ValidatePreClose(clock)),
		checkCloseOut: new CheckCloseOut(readTicketSet, checkRegisters, files, records, new ValidateCloseOut()),
	};
}

const program = basename(process.argv[1] ?? "validate_incident_workflow.ts");
const usage = `usage: ${program} [-h] [--step {identify,investigate,synthesize} | --scaffold | --pre-close | --close-out] [--repo-root REPO_ROOT] analysis_dir`;
const parsed = parseArguments(process.argv.slice(2));
if (parsed.kind === "error") {
	console.error(`${usage}\n${program}: error: ${parsed.message}`);
	process.exitCode = 2;
} else if (parsed.kind === "help") {
	console.log(
		`${usage}\n\nValidate a ticket working-analysis directory (state.md + steps) and its closed-out ticket set.\n\nDefault: validate completed steps through the header Phase value.\nWith --scaffold: structural-only validation of all copied steps.\nWith --step NAME: strict validation of only that step + header.\nWith --pre-close: validate readiness before working-set collapse.\nWith --close-out: validate the collapsed ticket durable set.\n\npositional arguments:\n  analysis_dir          Path to the analysis directory (or the ticket directory for --pre-close/--close-out)\n\noptions:\n  -h, --help            show this help message and exit\n  --step {identify,investigate,synthesize}\n  --scaffold\n  --pre-close\n  --close-out\n  --repo-root REPO_ROOT\n\nExit code 0 = pass, 1 = fail, 2 = close-out skipped. Warnings do not affect the exit code.`,
	);
} else {
	process.exitCode = runValidator(parsed.value, composeOperations());
}
