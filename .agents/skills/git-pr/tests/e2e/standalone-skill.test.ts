/**
 * Standalone distributability: an isolated copy of `git-pr` runs all three commands with only `zod`.
 *
 * R11 justification: spawning Node inside a copied temporary directory outside the repository
 * with only `zod` installed is the only boundary that proves zero cross-skill or monorepo
 * import leakage at runtime.
 */

import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { makeSingleStageDocument, makeSingleStagePublication, TITLE } from "#tests/support/publication-fixtures.ts";
import { createCommittedRepository, createFixtureEnvironment } from "#tests/support/git-repository-fixtures.ts";
import { makeSingleStageCapture } from "#tests/support/verification-fixtures.ts";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const roots: string[] = [];

function makeRoot(): string {
	const path = mkdtempSync(join(tmpdir(), "git-pr-standalone-e2e-"));
	roots.push(path);
	return path;
}

afterEach(() => {
	for (const path of roots.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe("standalone unified git-pr skill", () => {
	it("runs render, check-local and verify from an isolated copy with only zod provisioned", () => {
		const root = makeRoot();
		const runtime = join(root, "skill");
		mkdirSync(runtime, { recursive: true });
		cpSync(join(skillRoot, "package.json"), join(runtime, "package.json"));
		cpSync(join(skillRoot, "scripts"), join(runtime, "scripts"), { recursive: true });
		cpSync(
			join(skillRoot, "references", "_attribution-patterns.json"),
			join(runtime, "references", "_attribution-patterns.json"),
		);
		const runtimeModules = join(runtime, "node_modules");
		mkdirSync(runtimeModules, { recursive: true });
		cpSync(realpathSync(join(skillRoot, "node_modules", "zod")), join(runtimeModules, "zod"), {
			recursive: true,
			dereference: true,
		});

		const repo = createCommittedRepository(join(root, "repo"));
		const delivery = join(root, "delivery");
		mkdirSync(delivery, { recursive: true });
		const inputPath = join(delivery, "pr-publication.json");
		const bodyPath = join(delivery, "pr-body.md");
		const doc = makeSingleStageDocument({ headSha: repo.head, baseRef: "main" });
		const publication = makeSingleStagePublication({ headSha: repo.head, baseRef: "main" });
		writeFileSync(inputPath, JSON.stringify(doc), "utf8");

		const env = createFixtureEnvironment();
		delete env["NODE_PATH"];
		delete env["NODE_OPTIONS"];
		const cli = join(runtime, "scripts", "pr_publication.ts");

		const rendered = spawnSync(process.execPath, [cli, "render", "--input", inputPath, "--output", bodyPath], {
			cwd: runtime,
			encoding: "utf8",
			env,
		});
		expect(rendered.status, rendered.stderr).toBe(0);
		expect(JSON.parse(rendered.stdout)).toMatchObject({ status: "prepared", command: "render", title: TITLE });

		const checked = spawnSync(
			process.execPath,
			[cli, "check-local", "--input", inputPath, "--base", repo.base, "--body", bodyPath],
			{ cwd: repo.directory, encoding: "utf8", env },
		);
		expect(checked.status, checked.stderr).toBe(0);
		expect(JSON.parse(checked.stdout)).toMatchObject({ status: "clean", command: "check-local", matches: [] });

		const capture = makeSingleStageCapture(publication, 101, { body: readFileSync(bodyPath, "utf8") });
		const verified = spawnSync(
			process.execPath,
			[cli, "verify", "--input", inputPath, "--persisted", "-", "--pr", "101"],
			{
				cwd: runtime,
				encoding: "utf8",
				env,
				input: JSON.stringify(capture),
			},
		);
		expect(verified.status, verified.stderr).toBe(0);
		expect(JSON.parse(verified.stdout)).toMatchObject({ status: "verified", command: "verify", prNumber: 101 });
	});
});
