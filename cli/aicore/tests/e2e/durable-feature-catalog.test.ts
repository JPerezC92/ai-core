/**
 * End to end: AICore's durable feature catalog consolidates into 16 enduring
 * capability files that pass the ODD feature-file validator CLI with honest
 * derived statuses.
 *
 * Intent: verify the consolidation of `odd/features/` into 16 capability-named
 * contracts using the real `validate_feature_file.ts` CLI entry point (T5).
 */

import { spawnSync } from "node:child_process";
import { basename, join } from "node:path";

import { describe, expect, test } from "vitest";

import { CHECKOUT } from "#support/aicore-cli.e2e-harness.ts";

const VALIDATOR_SCRIPT = join(CHECKOUT, ".agents", "skills", "odd-workflow", "scripts", "validate_feature_file.ts");
const FEATURES_DIR = join(CHECKOUT, "odd", "features");

const EXPECTED_CATALOG: Readonly<Record<string, "achieved" | "partial">> = {
	"accepted-debt-register.md": "partial",
	"agent-roles-and-permissions.md": "achieved",
	"agent-skills.md": "achieved",
	"core-synchronization.md": "achieved",
	"development-tooling-standards.md": "partial",
	"git-workflow.md": "achieved",
	"implementation-architecture.md": "achieved",
	"incident-handling.md": "achieved",
	"instruction-loading.md": "achieved",
	"mcp-integration.md": "partial",
	"organic-driven-development.md": "achieved",
	"pull-request-publication.md": "achieved",
	"technical-collaboration.md": "achieved",
	"testing-architecture.md": "partial",
	"verification-contingency.md": "achieved",
	"workspace-toolchain.md": "achieved",
};

const OK_LINE_RE = /^ok (?<path>.+) — status: (?<status>achieved|partial|not started)$/u;

function parseValidatorOutput(stdout: string): Record<string, string> {
	const validated: Record<string, string> = {};
	const lines = stdout
		.split(/\r?\n/u)
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
	for (const line of lines) {
		const match = OK_LINE_RE.exec(line);
		expect(match, `unexpected validator line: ${line}`).not.toBeNull();
		const filePath = match?.groups?.["path"];
		const status = match?.groups?.["status"];
		expect(filePath).toBeDefined();
		expect(status).toBeDefined();
		if (filePath !== undefined && status !== undefined) {
			validated[basename(filePath)] = status;
		}
	}
	return validated;
}

describe("Durable feature catalog", () => {
	test("validate_feature_file.ts accepts the exact 16 capability files with expected statuses", () => {
		const run = spawnSync(process.execPath, [VALIDATOR_SCRIPT, FEATURES_DIR], {
			cwd: CHECKOUT,
			encoding: "utf8",
		});

		expect(run.error).toBeUndefined();
		expect(run.stderr).toBe("");
		expect(run.status, run.stdout).toBe(0);

		const validated = parseValidatorOutput(run.stdout);
		expect(validated).toEqual(EXPECTED_CATALOG);
	});
});
