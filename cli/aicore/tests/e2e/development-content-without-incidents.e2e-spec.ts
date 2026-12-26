/**
 * End to end: a development-only installation carries zero incident content and
 * a full installation loads the incident rules in both editors.
 *
 * Intent: the distribution requirement that a file split out of files loaded
 * through instructions joins the instructions list whenever it is delivered,
 * and that a development-only destination has no incident mention anywhere,
 * including its OpenCode configuration and Cursor rules. These cases install
 * this checkout's real payload into disposable destinations for both editors:
 * development-only, full, and full narrowed back to development.
 */

import { readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { parseJsoncObject } from "#domain/synchronization/jsonc.ts";
import { LocalFilesystemLayout } from "#infrastructure/synchronization/local-filesystem-layout.ts";
import { CHECKOUT, createFixture, invoke, type Fixture } from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";
const layout = new LocalFilesystemLayout();

/** Every spelling only incident content or its moved rules use. */
const INCIDENT_TERMS: readonly RegExp[] = [
	/\bincidents?\b/i,
	/\bincident-(?:workflow|handling)\b/i,
	/\bescalation-policy\b/i,
	/\b(?:LOCAL:)?S-\d\d\b/,
	/\bdiagnostics\//i,
	/\bincidents\//i,
	/\bregister-first\b/i,
];

const CONTRACT = ".aicore/core/knowledge/agent-contract.md";
const RULES = ".aicore/core/knowledge/agent-rules.md";
const WORKFLOW = ".aicore/core/knowledge/agent-workflow.md";
const INCIDENT_HANDLING = ".aicore/core/knowledge/incident-handling.md";
const INCIDENT_SKILL = ".agents/skills/incident-workflow/SKILL.md";
const DIAGNOSTICS = ".aicore/core/knowledge/diagnostics/symptoms.md";
const ESCALATION = ".aicore/core/knowledge/escalation-policy.md";
const OPENCODE_CONFIG = ".opencode/opencode.jsonc";
const CURSOR_RULES = ".cursor/rules";

const BASELINE_INSTRUCTIONS = [CONTRACT, RULES];
const FULL_INSTRUCTIONS = [...BASELINE_INSTRUCTIONS, INCIDENT_HANDLING];
const CURSOR_RULE_FILES = ["agent-contract.mdc", "agent-rules.mdc"];
const FULL_CURSOR_RULES = [...CURSOR_RULE_FILES, "incident-handling.mdc"];

/** Incident-unit paths each editor delivers, used to simulate an accepted retirement. */
const INCIDENT_PATHS = {
	opencode: [
		".aicore/core/knowledge/incident-handling.md",
		".aicore/core/knowledge/escalation-policy.md",
		".aicore/core/knowledge/diagnostics",
		".agents/skills/incident-workflow",
	],
	cursor: [
		".cursor/rules/incident-handling.mdc",
		".aicore/core/knowledge/escalation-policy.md",
		".aicore/core/knowledge/diagnostics",
		".agents/skills/incident-workflow",
	],
} as const;

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** The advanced command line for one run, with any extra options appended. */
function argumentsFor(command: "init" | "apply" | "check", created: Fixture, extra: readonly string[] = []): string[] {
	return [
		command,
		"--source",
		CHECKOUT,
		"--destination",
		created.destination,
		"--bindings",
		join(created.destination, BINDINGS),
		...extra,
	];
}

/** Whether a destination-relative path exists under the fixture. */
async function holds(created: Fixture, relative: string): Promise<boolean> {
	try {
		await stat(join(created.destination, relative));
		return true;
	} catch {
		return false;
	}
}

/** Every delivered file naming incident content, reading each file once. */
async function incidentMentions(root: string): Promise<string[]> {
	const files = await layout.enumerateFilesUnder(root);
	const offenders: string[] = [];
	for (const file of files) {
		const body = await readFile(join(root, file), "utf8");
		for (const [index, line] of body.split("\n").entries()) {
			if (INCIDENT_TERMS.some((term) => term.test(line))) {
				offenders.push(`${file}:${String(index + 1)}: ${line.trim()}`);
			}
		}
	}
	return offenders;
}

/** The instructions list of a delivered OpenCode configuration. */
async function instructionsOf(created: Fixture): Promise<readonly string[]> {
	const text = await readFile(join(created.destination, OPENCODE_CONFIG), "utf8");
	const value = parseJsoncObject(text)?.value["instructions"];
	return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** The sorted file names under the destination's Cursor rules directory. */
async function cursorRules(created: Fixture): Promise<readonly string[]> {
	return (await readdir(join(created.destination, CURSOR_RULES))).sort();
}

/** Remove the incident-unit paths so a non-interactive narrowed run can apply. */
async function acceptIncidentRetirement(created: Fixture, paths: readonly string[]): Promise<void> {
	// The terminal confirmation path is covered by the distribution-units suite;
	// here an accepted retirement is represented by the already-removed paths, so
	// the narrowed run writes and strips the incident instruction entry.
	for (const relative of paths) {
		await rm(join(created.destination, relative), { recursive: true, force: true });
	}
}

describe("a development-only installation", () => {
	test("OpenCode receives zero incident mentions and only the two baseline instructions", async () => {
		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(
			argumentsFor("init", created, ["--editor", "opencode", "--unit", "development"]),
			created,
		);
		expect(applied.status, applied.stderr).toBe(0);

		for (const relative of [CONTRACT, RULES, WORKFLOW]) {
			expect(await holds(created, relative), `${relative} must be delivered`).toBe(true);
		}
		for (const relative of [INCIDENT_HANDLING, INCIDENT_SKILL, DIAGNOSTICS, ESCALATION]) {
			expect(await holds(created, relative), `${relative} must stay out`).toBe(false);
		}
		expect(await instructionsOf(created)).toEqual(BASELINE_INSTRUCTIONS);
		expect(await incidentMentions(created.destination)).toEqual([]);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});

	test("Cursor receives zero incident mentions and only the two baseline rules", async () => {
		fixture = await createFixture({ editor: "cursor" });
		const created = fixture;

		const applied = await invoke(
			argumentsFor("init", created, ["--editor", "cursor", "--unit", "development"]),
			created,
		);
		expect(applied.status, applied.stderr).toBe(0);

		expect(await cursorRules(created)).toEqual(CURSOR_RULE_FILES);
		expect(await holds(created, ".cursor/rules/incident-handling.mdc")).toBe(false);
		expect(await holds(created, INCIDENT_HANDLING)).toBe(false);
		expect(await holds(created, OPENCODE_CONFIG)).toBe(false);
		expect(await incidentMentions(created.destination)).toEqual([]);

		for (const rule of CURSOR_RULE_FILES) {
			const body = await readFile(join(created.destination, CURSOR_RULES, rule), "utf8");
			expect(body.startsWith("---\nalwaysApply: true\n---\n\n")).toBe(true);
		}

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});
});

describe("a full installation", () => {
	test("OpenCode loads three instructions including the delivered incident handling rules", async () => {
		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created, ["--editor", "opencode"]), created);
		expect(applied.status, applied.stderr).toBe(0);

		expect(await instructionsOf(created)).toEqual(FULL_INSTRUCTIONS);
		const handling = await readFile(join(created.destination, INCIDENT_HANDLING), "utf8");
		expect(handling).toContain("## Register-first identification (HARD RULE)");
		expect(handling).toContain("## Diagnostic recovery");
		expect(handling).toContain("## Prior-incident parameter quarantine");
		expect(handling).toContain("## Ticket-system boundary");
		expect(handling).toContain("## Task navigation");
		expect(handling).toMatch(/S-01/);
		expect(handling).toMatch(/S-07/);
		expect(await holds(created, INCIDENT_SKILL)).toBe(true);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development, incident)");
	});

	test("Cursor loads three always-applied rules including incident-handling.mdc", async () => {
		fixture = await createFixture({ editor: "cursor" });
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created, ["--editor", "cursor"]), created);
		expect(applied.status, applied.stderr).toBe(0);

		expect(await cursorRules(created)).toEqual(FULL_CURSOR_RULES);
		const handling = await readFile(join(created.destination, CURSOR_RULES, "incident-handling.mdc"), "utf8");
		expect(handling.startsWith("---\nalwaysApply: true\n---\n\n")).toBe(true);
		expect(handling).toContain("## Register-first identification (HARD RULE)");
		for (const rule of CURSOR_RULE_FILES) {
			const body = await readFile(join(created.destination, CURSOR_RULES, rule), "utf8");
			expect(body.startsWith("---\nalwaysApply: true\n---\n\n")).toBe(true);
		}

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development, incident)");
	});
});

describe("narrowing a full installation to development", () => {
	test("OpenCode drops the incident instruction it no longer delivers", async () => {
		fixture = await createFixture();
		const created = fixture;

		const full = await invoke(argumentsFor("init", created, ["--editor", "opencode"]), created);
		expect(full.status, full.stderr).toBe(0);
		expect(await instructionsOf(created)).toEqual(FULL_INSTRUCTIONS);

		const offered = await invoke(argumentsFor("apply", created, ["--unit", "development"]), created);
		expect(offered.status).toBe(1);
		expect(offered.stderr).toContain("deletion declined");
		expect(offered.stderr).toContain(INCIDENT_HANDLING);

		await acceptIncidentRetirement(created, INCIDENT_PATHS.opencode);
		const narrowed = await invoke(argumentsFor("apply", created, ["--unit", "development"]), created);
		expect(narrowed.status, narrowed.stderr).toBe(0);

		expect(await instructionsOf(created)).toEqual(BASELINE_INSTRUCTIONS);
		expect(await holds(created, INCIDENT_HANDLING)).toBe(false);
		expect(await incidentMentions(created.destination)).toEqual([]);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});

	test("Cursor drops the incident rule it no longer delivers", async () => {
		fixture = await createFixture({ editor: "cursor" });
		const created = fixture;

		const full = await invoke(argumentsFor("init", created, ["--editor", "cursor"]), created);
		expect(full.status, full.stderr).toBe(0);
		expect(await cursorRules(created)).toEqual(FULL_CURSOR_RULES);

		const offered = await invoke(argumentsFor("apply", created, ["--unit", "development"]), created);
		expect(offered.status).toBe(1);
		expect(offered.stderr).toContain("deletion declined");
		expect(offered.stderr).toContain(".cursor/rules/incident-handling.mdc");

		await acceptIncidentRetirement(created, INCIDENT_PATHS.cursor);
		const narrowed = await invoke(argumentsFor("apply", created, ["--unit", "development"]), created);
		expect(narrowed.status, narrowed.stderr).toBe(0);

		expect(await cursorRules(created)).toEqual(CURSOR_RULE_FILES);
		expect(await incidentMentions(created.destination)).toEqual([]);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});
});
