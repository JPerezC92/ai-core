/**
 * End to end: choosing which units a destination receives.
 *
 * The operator's first want is that the development content can be distributed
 * on its own, without the incident content. These cases run the assembled entry
 * point over disposable trees: a development selection installs the development
 * payload and nothing from the incident unit, a run with no unit keeps the full
 * distribution, a recorded selection is reused, narrowing a full installation
 * lists the incident payload for deletion and writes nothing without a terminal,
 * and a unit the build does not offer is refused by name.
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { createRepresentativeFixture, invoke, type RepresentativeFixture } from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";

/** One baseline payload file: delivered for every selection. */
const BASELINE_FILE = ".aicore/core/knowledge/agent-rules.md";

/** One development payload file. */
const DEVELOPMENT_FILE = ".agents/skills/op-model/SKILL.md";

/** The incident payload the representative source clears. */
const INCIDENT_FILES = [
	".agents/skills/incident-workflow/references/local-symptoms-template.md",
	".agents/skills/incident-workflow/references/local-problems-template.md",
	".aicore/core/knowledge/diagnostics/symptoms.md",
	".aicore/core/knowledge/diagnostics/problems.md",
	".aicore/core/knowledge/diagnostics/diagnostic-guidance.md",
] as const;

let fixture: RepresentativeFixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** The advanced command line for one run, with any extra options appended. */
function argumentsFor(
	command: "init" | "apply" | "check",
	created: RepresentativeFixture,
	extra: readonly string[] = [],
): string[] {
	return [
		command,
		"--source",
		created.source,
		"--destination",
		created.destination,
		"--bindings",
		join(created.destination, BINDINGS),
		...extra,
	];
}

/** Whether a destination-relative path exists under the fixture. */
async function holds(created: RepresentativeFixture, relative: string): Promise<boolean> {
	try {
		await stat(join(created.destination, relative));
		return true;
	} catch {
		return false;
	}
}

/** The inventory text a run wrote. */
function inventory(created: RepresentativeFixture): Promise<string> {
	return readFile(join(created.destination, BINDINGS), "utf8");
}

/** Install the development unit alone and answer the fixture. */
async function installDevelopmentOnly(): Promise<RepresentativeFixture> {
	const created = await createRepresentativeFixture();
	const applied = await invoke(argumentsFor("init", created, ["--unit", "development"]), created);
	expect(applied.status, applied.stderr).toBe(0);
	return created;
}

describe("a development-only selection", () => {
	test("installs the development payload and leaves the incident content out", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created, ["--unit", "development"]), created);
		expect(applied.status, applied.stderr).toBe(0);
		expect(applied.stdout).toMatch(/applied/);

		expect(await holds(created, BASELINE_FILE)).toBe(true);
		expect(await holds(created, DEVELOPMENT_FILE)).toBe(true);
		for (const relative of INCIDENT_FILES) {
			expect(await holds(created, relative), `${relative} must not be delivered`).toBe(false);
		}

		expect(await inventory(created)).toContain("units: [development]");

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});

	test("is reused by a later run that names no unit", async () => {
		fixture = await installDevelopmentOnly();
		const created = fixture;

		const applied = await invoke(argumentsFor("apply", created), created);
		expect(applied.status, applied.stderr).toBe(0);

		for (const relative of INCIDENT_FILES) {
			expect(await holds(created, relative), `${relative} must stay out`).toBe(false);
		}
		expect(await inventory(created)).toContain("units: [development]");

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});
});

describe("a run that selects no unit", () => {
	test("keeps the full distribution and records no narrowed selection", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);

		expect(await holds(created, DEVELOPMENT_FILE)).toBe(true);
		for (const relative of INCIDENT_FILES) {
			expect(await holds(created, relative), `${relative} must be delivered`).toBe(true);
		}
		expect(await inventory(created)).not.toContain("units:");

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development, incident)");
	});
});

describe("narrowing a full installation", () => {
	test("lists the incident payload for deletion and writes nothing without a terminal", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);

		const narrowed = await invoke(argumentsFor("apply", created, ["--unit", "development"]), created);
		expect(narrowed.status).toBe(1);
		expect(narrowed.stderr).toContain("deletion declined");
		for (const relative of INCIDENT_FILES) {
			expect(narrowed.stderr, `the plan must offer ${relative}`).toContain(relative);
		}

		for (const relative of INCIDENT_FILES) {
			expect(await holds(created, relative), `${relative} must still be there`).toBe(true);
		}
		expect(await inventory(created)).not.toContain("units:");
	});

	test("check verifies a selection without changing the installation", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);
		const before = await inventory(created);

		const checked = await invoke(argumentsFor("check", created, ["--unit", "development"]), created);
		expect(checked.status).toBe(1);
		expect(checked.stderr).toMatch(/managed path no longer distributed: .+/);
		expect(await inventory(created)).toBe(before);
	});
});

describe("a unit the build does not offer", () => {
	test("an unknown unit is refused by name with the valid selection", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const refused = await invoke(argumentsFor("apply", created, ["--unit", "operations"]), created);
		expect(refused.status).toBe(2);
		expect(refused.stderr).toContain(`unknown unit "operations"`);
		expect(refused.stderr).toContain("development, incident");
		expect(await holds(created, BINDINGS)).toBe(false);
	});

	test("the baseline cannot be selected, because it always travels", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const refused = await invoke(argumentsFor("init", created, ["--unit", "baseline"]), created);
		expect(refused.status).toBe(2);
		expect(refused.stderr).toContain(`"baseline" is not selectable`);
		expect(refused.stderr).toContain("development, incident");
		expect(await holds(created, BINDINGS)).toBe(false);
	});
});

describe("a registry that does not declare its units", () => {
	test("a row without a unit is refused as malformed input before anything is written", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;

		const clearancePath = join(created.source, "distribution-clearance.json");
		const clearance = JSON.parse(await readFile(clearancePath, "utf8")) as {
			schema: number;
			cleared: Record<string, Record<string, unknown> | undefined>;
		};
		const record = clearance.cleared[".agents/skills/op-model/"];
		if (record === undefined) {
			throw new Error("the representative registry must clear the development skill");
		}
		delete record["unit"];
		await writeFile(clearancePath, `${JSON.stringify(clearance, null, 2)}\n`, "utf8");

		const applied = await invoke(argumentsFor("init", created), created);
		expect(applied.status).toBe(2);
		expect(applied.stderr).toContain("declares no unit");
		expect(applied.stderr).toContain("requires unit in baseline, development, incident");
		expect(await holds(created, BINDINGS)).toBe(false);
	});

	test("an unknown unit in the registry is refused as malformed input", async () => {
		fixture = await createRepresentativeFixture();
		const created = fixture;
		// The destination starts enrolled, so the failure below is the registry's and
		// not a missing inventory.
		await mkdir(join(created.destination, ".aicore"), { recursive: true });
		await writeFile(
			join(created.destination, BINDINGS),
			["schema: 1", "editor: opencode", "units: [development]", "bindings: []", ""].join("\n"),
			"utf8",
		);

		const clearancePath = join(created.source, "distribution-clearance.json");
		const clearance = JSON.parse(await readFile(clearancePath, "utf8")) as {
			schema: number;
			cleared: Record<string, Record<string, unknown> | undefined>;
		};
		const record = clearance.cleared[".aicore/core/knowledge/diagnostics/"];
		if (record === undefined) {
			throw new Error("the representative registry must clear the diagnostics root");
		}
		record["unit"] = "operations";
		await writeFile(clearancePath, `${JSON.stringify(clearance, null, 2)}\n`, "utf8");

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status).toBe(2);
		expect(checked.stderr).toContain(`declares an unknown unit: "operations"`);
	});
});
