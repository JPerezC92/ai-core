/**
 * End to end: `git-pr-workflow` is retired from the checkout and distribution,
 * and `git-pr` delivers the unified pull-request publication CLI and policy.
 *
 * Intent: consolidating local pull-request publication into `git-pr` removes
 * `.agents/skills/git-pr-workflow/` from the repository and distribution
 * clearance, delivers the unified `git-pr` runtime and attribution policy on
 * enrollment, and plans safe retirement when syncing a previously enrolled
 * destination whose inventory still owns `git-pr-workflow`.
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { CHECKOUT, createFixture, invoke, type Fixture } from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

describe("git-pr-workflow retirement and unified git-pr distribution", () => {
	test("retires git-pr-workflow from the checkout and clearance while delivering unified git-pr", async () => {
		await expect(stat(join(CHECKOUT, ".agents", "skills", "git-pr-workflow"))).rejects.toThrow();

		const clearance = JSON.parse(await readFile(join(CHECKOUT, "distribution-clearance.json"), "utf8")) as {
			cleared: Record<string, unknown>;
		};
		expect(clearance.cleared[".agents/skills/git-pr-workflow/"]).toBeUndefined();
		expect(clearance.cleared[".agents/skills/git-pr/"]).toEqual({ mode: "raw", unit: "development" });

		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(
			[
				"init",
				"--source",
				CHECKOUT,
				"--destination",
				created.destination,
				"--bindings",
				join(created.destination, BINDINGS),
				"--editor",
				"opencode",
				"--unit",
				"development",
			],
			created,
		);
		expect(applied.status, applied.stderr).toBe(0);

		await expect(stat(join(created.destination, ".agents", "skills", "git-pr-workflow"))).rejects.toThrow();
		await expect(
			stat(join(created.destination, ".agents", "skills", "git-pr", "scripts", "pr_publication.ts")),
		).resolves.toBeDefined();
		await expect(
			stat(join(created.destination, ".agents", "skills", "git-pr", "references", "_attribution-patterns.json")),
		).resolves.toBeDefined();
	});

	test("reports previously enrolled git-pr-workflow files as retired when checking a synced destination", async () => {
		fixture = await createFixture();
		const created = fixture;
		const bindingsPath = join(created.destination, BINDINGS);

		const enrolled = await invoke(
			[
				"init",
				"--source",
				CHECKOUT,
				"--destination",
				created.destination,
				"--bindings",
				bindingsPath,
				"--editor",
				"opencode",
				"--unit",
				"development",
			],
			created,
		);
		expect(enrolled.status, enrolled.stderr).toBe(0);

		const legacySkillPath = ".agents/skills/git-pr-workflow/SKILL.md";
		const legacyDestination = join(created.destination, legacySkillPath);
		await mkdir(dirname(legacyDestination), { recursive: true });
		await writeFile(legacyDestination, "legacy skill content\n", "utf8");
		const existingBindings = await readFile(bindingsPath, "utf8");
		const updatedBindings = existingBindings.replace(
			"  - .agents/skills/git-pr/SKILL.md\n",
			`  - .agents/skills/git-pr/SKILL.md\n  - ${legacySkillPath}\n`,
		);
		expect(updatedBindings).not.toBe(existingBindings);
		await writeFile(bindingsPath, updatedBindings, "utf8");

		const checked = await invoke(
			[
				"check",
				"--source",
				CHECKOUT,
				"--destination",
				created.destination,
				"--bindings",
				bindingsPath,
				"--unit",
				"development",
			],
			created,
		);
		expect(checked.status).toBe(1);
		expect(checked.stdout + checked.stderr).toContain(legacySkillPath);
	});
});
