#!/usr/bin/env node
/**
 * Authorized initialization entry point for a project's diagnostic registers.
 *
 * This is the runnable operation the incident workflow calls before a first
 * identification. It creates a missing register from its shipped template and
 * never rewrites one that exists; an existing malformed register is reported
 * and left untouched. Exit status: 0 created or kept with no defect (or help),
 * 1 a reported defect, 2 a usage error that writes nothing.
 */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

import { InitializeLocalRegisters } from "./incident_workflow_pkg/application/initialize_local_registers.ts";
import { ValidateDiagnosticKnowledge } from "./incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import { readProblemRows } from "./incident_workflow_pkg/infrastructure/records.ts";

const SKILL_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const USAGE = "usage: init_local_registers.ts <repo-root>";

function usageError(reason: string): number {
	console.error(reason);
	console.error(USAGE);
	return 2;
}

function main(argv: readonly string[]): number {
	if (argv.includes("--help") || argv.includes("-h")) {
		console.log(USAGE);
		return 0;
	}
	const unknown = argv.find((argument) => argument.startsWith("-"));
	if (unknown !== undefined) return usageError(`unknown option: ${unknown}`);
	const [repoRoot, ...extra] = argv;
	if (repoRoot === undefined) return usageError("missing <repo-root>");
	if (extra.length > 0) return usageError(`unexpected argument: ${extra[0]!}`);
	// A mistyped root would otherwise be created, registers and all.
	if (!statSync(repoRoot, { throwIfNoEntry: false })?.isDirectory()) {
		return usageError(`<repo-root> is not a directory: ${repoRoot}`);
	}
	/** Resolve a port path against the repo root unless it is already absolute. */
	const resolve = (path: string): string => (isAbsolute(path) ? path : join(repoRoot, path));
	const localSymptomsPath = "incidents/diagnostics/symptoms.md";
	const localProblemsPath = "incidents/diagnostics/problems.md";

	const result = new InitializeLocalRegisters(
		{
			isFile: (path) => existsSync(resolve(path)),
			readText: (path) => readFileSync(resolve(path), "utf8"),
			writeText: (path, content) => {
				writeFileSync(resolve(path), content, "utf8");
			},
			ensureDirectory: (path) => {
				mkdirSync(resolve(path), { recursive: true });
			},
			loadProblemRows: (path) =>
				existsSync(resolve(path)) ? readProblemRows(readFileSync(resolve(path), "utf8")) : null,
		},
		new ValidateDiagnosticKnowledge(),
	).execute({
		localSymptomsPath,
		localProblemsPath,
		localSymptomsTemplate: join(SKILL_ROOT, "references", "local-symptoms-template.md"),
		localProblemsTemplate: join(SKILL_ROOT, "references", "local-problems-template.md"),
		baselineSymptomsPath: ".aicore/core/knowledge/diagnostics/symptoms.md",
	});

	for (const path of result.created) console.log(`created ${path}`);
	for (const path of result.kept) console.log(`kept ${path}`);
	for (const violation of result.violations) console.error(violation);
	return result.violations.length === 0 ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
