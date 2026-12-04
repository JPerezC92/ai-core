/**
 * End to end: the exclusive-ownership distribution contract.
 *
 * Three user-facing results, each through the assembled entry point: an empty
 * destination receives the whole desired set and verifies as current; a path
 * that already exists outside the inventory blocks the run and is reported
 * without touching anything; and a managed path that leaves the distribution is
 * not deleted when the operator declines.
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import {
	REVISION,
	createRepresentativeFixture,
	invokeWithRevision,
	type RepresentativeFixture,
} from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";
const REPORT = ".aicore/sync-report.md";
const CONTRACT = ".aicore/core/knowledge/agent-contract.md";
const RULES = ".aicore/core/knowledge/agent-rules.md";

let fixture: RepresentativeFixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** The advanced command line for one run. */
function argumentsFor(command: "init" | "apply" | "check", created: RepresentativeFixture): string[] {
	return [
		command,
		"--source",
		created.source,
		"--destination",
		created.destination,
		"--bindings",
		join(created.destination, BINDINGS),
		"--source-revision",
		REVISION,
	];
}

describe("exclusive ownership distribution", () => {
	test("an empty destination receives the desired set, records it, and verifies as current", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invokeWithRevision(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);
		expect(applied.stdout).toMatch(/applied/);

		// The distributed file is the source's bytes, not a transformed region.
		const delivered = await readFile(join(created.destination, RULES), "utf8");
		const source = await readFile(join(created.source, RULES), "utf8");
		expect(delivered).toBe(source);
		expect(delivered.startsWith("# Shared Agent Rules")).toBe(true);

		const contract = await readFile(join(created.destination, CONTRACT), "utf8");
		expect(contract.startsWith("# Agent contract")).toBe(true);

		const bindings = await readFile(join(created.destination, BINDINGS), "utf8");
		expect(bindings).toContain(`core_revision: "${REVISION}"`);
		expect(bindings).not.toContain("pending:");

		const checked = await invokeWithRevision(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current");
	});

	test("a desired path that already exists outside the inventory blocks the run and is reported", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;
		const planted = join(created.destination, RULES);
		await mkdir(dirname(planted), { recursive: true });
		await writeFile(planted, "project-owned content\n", "utf8");

		const applied = await invokeWithRevision(argumentsFor("init", created), created);
		expect(applied.status).toBe(1);
		expect(applied.stderr).toContain("ownership collision");
		expect(applied.stderr).toContain(RULES);

		// The contract names the report's path, and the report names the collision.
		expect(applied.stderr).toContain("sync-report.md");
		const report = await readFile(join(created.destination, REPORT), "utf8");
		expect(report).toContain(`\`${RULES}\``);
		expect(report).toContain("No distributed file was created, updated or deleted.");

		// Nothing else was written: the planted file is untouched and no other
		// desired path arrived.
		expect(await readFile(planted, "utf8")).toBe("project-owned content\n");
		await expect(stat(join(created.destination, CONTRACT))).rejects.toThrow();
		await expect(stat(join(created.destination, BINDINGS))).rejects.toThrow();
	});

	test("a managed path that leaves the distribution is not deleted when the operator declines", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invokeWithRevision(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);
		expect((await stat(join(created.destination, RULES))).isFile()).toBe(true);

		// The source withdraws the file from distribution by removing its clearance
		// row: the desired set no longer contains the path, while the destination
		// still holds it as a managed file.
		const clearancePath = join(created.source, "distribution-clearance.json");
		const clearance = JSON.parse(await readFile(clearancePath, "utf8")) as {
			cleared: Record<string, unknown>;
		};
		delete clearance.cleared[RULES];
		await writeFile(clearancePath, `${JSON.stringify(clearance, null, 2)}\n`, "utf8");

		const declined = await invokeWithRevision(argumentsFor("apply", created), created);
		// No interactive terminal in the harness: the run declines without asking.
		expect(declined.status).toBe(1);
		expect(declined.stderr).toContain("deletion declined");
		expect((await stat(join(created.destination, RULES))).isFile()).toBe(true);
	});
});
