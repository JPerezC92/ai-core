/**
 * End to end: the development content no longer points at the incident content.
 *
 * Intent: the development part is distributable on its own, so a development-only
 * installation from this checkout must leave no dangling reference while a full
 * installation still routes formal incident work through the incident-unit document.
 * These cases install this checkout's real payload, never a representative subset,
 * because the rules that still named incident content are the shared documents
 * themselves.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { CHECKOUT, createFixture, invoke, type Fixture } from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";

/** Names only incident-unit content uses. */
const INCIDENT_NAMES = ["incident-workflow", "escalation-policy", "diagnostics/"] as const;

/** The shared documents a destination loads in every session. */
const CONTRACT = ".aicore/core/knowledge/agent-contract.md";
const RULES = ".aicore/core/knowledge/agent-rules.md";
const WORKFLOW = ".aicore/core/knowledge/agent-workflow.md";

/** The incident-unit document the shared documents route to. */
const INCIDENT_HANDLING = ".aicore/core/knowledge/incident-handling.md";

/** The condition that makes a pointer to the incident-unit document safe to leave in place. */
const UNIT_INSTALLED = /incident unit is installed/i;

/** Every line of one shared document that names the incident-unit document. */
function pointerLines(body: string): string[] {
	return body.split("\n").filter((line) => line.includes(INCIDENT_HANDLING));
}

/** The incident skill the incident-unit document routes to. */
const INCIDENT_SKILL = ".agents/skills/incident-workflow/SKILL.md";

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** The advanced command line this checkout answers for one run. */
function argumentsFor(command: "init" | "check", created: Fixture, extra: readonly string[] = []): string[] {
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

/** Every delivered file that names one of the incident-unit resources. */
async function filesNamingIncidentContent(root: string): Promise<string[]> {
	const entries = await readdir(root, { recursive: true, withFileTypes: true });
	const offenders: string[] = [];
	for (const entry of entries) {
		if (!entry.isFile() || entry.parentPath === undefined) {
			continue;
		}
		const path = join(entry.parentPath, entry.name);
		const body = await readFile(path, "utf8");
		if (INCIDENT_NAMES.some((name) => body.includes(name))) {
			offenders.push(path.slice(root.length + 1));
		}
	}
	return offenders;
}

/** Every delivered file with a pointer to the incident-unit document that omits its condition. */
async function filesWithUnconditionalIncidentPointer(root: string): Promise<string[]> {
	const entries = await readdir(root, { recursive: true, withFileTypes: true });
	const offenders: string[] = [];
	for (const entry of entries) {
		if (!entry.isFile() || entry.parentPath === undefined) {
			continue;
		}
		const path = join(entry.parentPath, entry.name);
		const body = await readFile(path, "utf8");
		for (const line of pointerLines(body)) {
			if (!UNIT_INSTALLED.test(line)) {
				offenders.push(`${path.slice(root.length + 1)}: ${line.trim()}`);
				break;
			}
		}
	}
	return offenders;
}

describe("a development-only installation from this checkout", () => {
	test("delivers no reference to the incident content it does not hold", async () => {
		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created, ["--unit", "development"]), created);
		expect(applied.status, applied.stderr).toBe(0);
		expect(applied.stdout).toMatch(/applied/);

		// The scan must be able to see the shared documents it is exonerating.
		expect(await holds(created, CONTRACT)).toBe(true);
		expect(await holds(created, RULES)).toBe(true);
		expect(await holds(created, WORKFLOW)).toBe(true);
		expect(await holds(created, INCIDENT_HANDLING)).toBe(false);
		expect(await holds(created, INCIDENT_SKILL)).toBe(false);

		expect(await filesNamingIncidentContent(created.destination)).toEqual([]);

		// The shared documents may name the incident-unit document only as a pointer
		// that states its condition; an unconditional read would point at absent
		// content in exactly the destination this case installs.
		for (const document of [CONTRACT, WORKFLOW]) {
			const pointers = pointerLines(await readFile(join(created.destination, document), "utf8"));
			expect(pointers.length, `${document} must keep its conditional pointer`).toBeGreaterThan(0);
		}
		expect(await filesWithUnconditionalIncidentPointer(created.destination)).toEqual([]);

		const rules = await readFile(join(created.destination, RULES), "utf8");
		expect(rules).not.toMatch(/S-\d\d/);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development)");
	});
});

describe("a full installation from this checkout", () => {
	test("routes formal incident work through the incident-unit document", async () => {
		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(argumentsFor("init", created), created);
		expect(applied.status, applied.stderr).toBe(0);

		const contract = await readFile(join(created.destination, CONTRACT), "utf8");
		const workflow = await readFile(join(created.destination, WORKFLOW), "utf8");
		expect(contract).toContain(INCIDENT_HANDLING);
		expect(workflow).toContain(INCIDENT_HANDLING);

		const handling = await readFile(join(created.destination, INCIDENT_HANDLING), "utf8");
		expect(handling).toContain("## Register-first identification (HARD RULE)");
		expect(handling).toContain("## Task navigation");
		expect(handling).toContain("incident-workflow");
		expect(handling).toContain("escalation-policy.md");
		expect(handling).toMatch(/S-01/);
		expect(handling).toMatch(/S-07/);
		expect(await holds(created, INCIDENT_SKILL)).toBe(true);

		// The general recovery rules stay shared, without the catalog identifiers.
		const rules = await readFile(join(created.destination, RULES), "utf8");
		expect(rules).toContain("**Version-first rule:**");
		expect(rules).toContain("**Stop-and-ask rule:**");
		expect(rules).not.toMatch(/S-\d\d/);

		const checked = await invoke(argumentsFor("check", created), created);
		expect(checked.status, checked.stderr).toBe(0);
		expect(checked.stdout.trim()).toBe("current (units: baseline, development, incident)");
	});
});
