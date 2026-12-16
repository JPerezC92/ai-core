/**
 * End to end: AICore's durable feature catalog consolidates into 16 enduring
 * capability files that pass the ODD feature-file validator CLI with honest
 * derived statuses and scoped standard-adoption marks.
 *
 * Intent: verify the consolidation of `odd/features/` from 22 fragmented or
 * task-named documents into 16 capability-named contracts (including the
 * consolidated `workspace-toolchain.md` and split `implementation-architecture.md`
 * and `testing-architecture.md`) using the real `validate_feature_file.ts` CLI.
 */

import { spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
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

const RETIRED_LEGACY_FILES: readonly string[] = [
	"agent-execution-permissions.md",
	"agent-workforce.md",
	"architecture-contract.md",
	"cheapest-test-boundary.md",
	"code-style-enforcement.md",
	"core-sync-source-lifecycle.md",
	"durable-feature-file.md",
	"instruction-context.md",
	"mcp-server-launch.md",
	"pr-publication.md",
	"simplify-git-workflow.md",
	"skill-authoring.md",
	"standalone-skill-utilities.md",
	"toolchain-versioning.md",
	"typescript-module-resolution.md",
	"typescript-testing.md",
];

/** Only features adopting a named external standard carry requirement marks. */
const STANDARD_ADOPTING_FILES: ReadonlySet<string> = new Set(["organic-driven-development.md"]);

const OK_LINE_RE = /^ok (?<path>.+) — status: (?<status>achieved|partial|not started)$/u;
const MARKED_REQUIREMENT_RE = /^- \[[x ]\] R\d+ `[^`]+` — /u;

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
	test("validate_feature_file.ts accepts the exact 16 capability files with expected statuses and zero legacy files", async () => {
		const run = spawnSync(process.execPath, [VALIDATOR_SCRIPT, FEATURES_DIR], {
			cwd: CHECKOUT,
			encoding: "utf8",
		});

		expect(run.error).toBeUndefined();
		expect(run.stderr).toBe("");
		expect(run.status, run.stdout).toBe(0);

		const validated = parseValidatorOutput(run.stdout);
		expect(validated).toEqual(EXPECTED_CATALOG);

		const entries = await readdir(FEATURES_DIR);
		for (const retired of RETIRED_LEGACY_FILES) {
			expect(entries).not.toContain(retired);
		}
	});

	test("standard-adoption marks appear only in features that adopt a named external standard", async () => {
		const entries = (await readdir(FEATURES_DIR)).filter((name) => name.endsWith(".md")).sort();

		const filesWithMarks: string[] = [];
		for (const file of entries) {
			const content = await readFile(join(FEATURES_DIR, file), "utf8");
			const hasMark = content.split(/\r?\n/u).some((line) => MARKED_REQUIREMENT_RE.test(line));
			if (hasMark) {
				filesWithMarks.push(file);
			}
		}

		expect(filesWithMarks).toEqual([...STANDARD_ADOPTING_FILES].sort());
	});
});
