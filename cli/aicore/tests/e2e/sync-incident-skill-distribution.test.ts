/**
 * End to end: the incident skill's corrected content reaches a destination.
 *
 * One behavioral concern — the corrected incident workflow and the shared
 * knowledge it depends on are distributable through the existing mechanism: the
 * destination receives the source's current core region and raw payload, its own
 * project region and its own diagnostic records survive byte for byte, and the
 * destination's own reconciliation decision remains the one that accepts the
 * update.
 *
 * The source is a disposable tree holding real checkout bytes for the changed
 * paths, and the clearance registry mirrors the real rows for exactly those
 * paths, so the modes under test are the modes this repository ships. The
 * destination is a temporary directory the fixture owns (T18).
 */

import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import {
	CHECKOUT,
	REVISION,
	createFixture,
	invoke,
	type Fixture,
	type Invocation,
} from "#support/aicore-cli.e2e-harness.ts";

/** The changed distributed paths, copied from the real checkout into the source. */
const SOURCE_FILES = [
	"AGENTS.md",
	".agents/skills/incident-workflow/SKILL.md",
	".agents/skills/incident-workflow/references/_consistency-checklist.md",
	".agents/skills/incident-workflow/references/analysis/state.md",
	".agents/skills/incident-workflow/scripts/incident_workflow_pkg/domain/rules.ts",
	".aicore/core/knowledge/diagnostics/diagnostic-guidance.md",
	".aicore/core/knowledge/agent-workflow.md",
] as const;

/** The skill file whose core region the update replaces. */
const SKILL_FILE = ".agents/skills/incident-workflow/SKILL.md";

/** The raw payload the update delivers byte for byte. */
const RAW_REFERENCE_FILE = ".agents/skills/incident-workflow/references/_consistency-checklist.md";
const STATE_TEMPLATE = ".agents/skills/incident-workflow/references/analysis/state.md";
const VALIDATOR_RULES = ".agents/skills/incident-workflow/scripts/incident_workflow_pkg/domain/rules.ts";
const OLD_MARKER = "previous fixture revision";
const NEXT_REVISION = "1111111111111111111111111111111111111111";

/** The shared knowledge file delivered as a core region. */
const DIAGNOSTIC_GUIDANCE_FILE = ".aicore/core/knowledge/diagnostics/diagnostic-guidance.md";

/** The shared workflow file delivered as raw bytes. */
const SHARED_WORKFLOW_FILE = ".aicore/core/knowledge/agent-workflow.md";

/** A destination-owned diagnostic record no binding names. */
const DESTINATION_REGISTER = "incidents/diagnostics/problems.md";

/** The destination-owned content its owner places in the skill's project region. */
const DESTINATION_PROJECT_REGION = ["## Destination routing", "", "Our own routing detail.", ""].join("\n");

/** The destination-owned register row the update must not disturb. */
const DESTINATION_REGISTER_BODY = [
	"| ID | Date | Team | Symptom | System | Module | Problem | Discriminators | Exclusions | Evidence | Root cause | Lifecycle | Allow_exact | Status |",
	"|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
	"| P-001 | 2026-01-01 | incident | S-05 | billing | ingest | destination-owned pattern | host=cdn-a | host=cdn-b | case:incidents/2026-01-01 #1/ticket_1.md | cache miss | active | yes | open |",
	"",
].join("\n");

/** The clearance registry the real repository declares for these paths. */
const CLEARANCE = {
	schema: 1,
	cleared: {
		"AGENTS.md": { mode: "region", role: "root" },
		".agents/skills/incident-workflow/": { mode: "raw", region_files: ["SKILL.md"] },
		".aicore/core/knowledge/diagnostics/": { mode: "region" },
		".aicore/core/knowledge/agent-workflow.md": { mode: "raw" },
	},
} as const;

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** Build a disposable source holding real checkout bytes for the changed paths. */
async function createSource(root: string): Promise<string> {
	const source = join(root, "source");
	for (const relative of SOURCE_FILES) {
		const target = join(source, relative);
		await mkdir(dirname(target), { recursive: true });
		await copyFile(join(CHECKOUT, relative), target);
	}
	await writeFile(join(source, "distribution-clearance.json"), `${JSON.stringify(CLEARANCE, null, 2)}\n`, "utf8");
	return source;
}

/** The arguments one engine command takes over the fixture. */
function argumentsFor(
	command: "init" | "apply" | "check",
	source: string,
	created: Fixture,
	revision: string,
): string[] {
	return [
		command,
		"--source",
		source,
		"--destination",
		created.destination,
		"--bindings",
		join(created.destination, ".aicore", "core.yaml"),
		"--source-revision",
		revision,
		"--editor",
		"opencode",
		...(command === "init" ? ["--bind-cleared"] : []),
	];
}

/** Run one engine command over the fixture. */
function run(
	command: "init" | "apply" | "check",
	source: string,
	created: Fixture,
	revision = REVISION,
): Promise<Invocation> {
	return invoke(argumentsFor(command, source, created, revision), { fixture: created, revision });
}

/** The bytes between a file's core-region markers, excluding the marker lines. */
function coreRegion(text: string): string {
	const begin = text.indexOf("<!-- core:begin -->");
	const end = text.indexOf("<!-- core:end -->");
	if (begin < 0 || end < 0 || end < begin) throw new Error("the document carries no core region");
	return text.slice(begin + "<!-- core:begin -->".length, end);
}

/** The destination's own content, placed in the project region its owner owns. */
function withDestinationRegion(text: string): string {
	const begin = "<!-- project:begin -->";
	const end = "<!-- project:end -->";
	const start = text.indexOf(begin);
	const stop = text.indexOf(end);
	if (start < 0 || stop < 0) throw new Error("the document carries no project region");
	return `${text.slice(0, start + begin.length)}\n${DESTINATION_PROJECT_REGION}${text.slice(stop)}`;
}

/** The bindings document with its own pending list cleared, as its owner does. */
function clearPending(text: string): string {
	const start = text.indexOf("pending:");
	if (start < 0) throw new Error("the bindings document declares no pending list");
	return `${text.slice(0, start)}pending: []\n`;
}

describe("incident skill distribution", () => {
	test("the corrected content reaches a destination while its own records and region survive", async () => {
		const created = await createFixture({ editor: "opencode" });
		fixture = created;
		const source = await createSource(created.root);

		// Enroll an older source revision, then replace it with the real current
		// checkout bytes before applying the next revision.
		for (const relative of [SKILL_FILE, RAW_REFERENCE_FILE, STATE_TEMPLATE, VALIDATOR_RULES]) {
			const path = join(source, relative);
			const text = await readFile(path, "utf8");
			await writeFile(
				path,
				relative === SKILL_FILE
					? text.replace("<!-- core:begin -->", `<!-- core:begin -->\n${OLD_MARKER}`)
					: `${text}\n${relative.endsWith(".ts") ? "// " : ""}${OLD_MARKER}\n`,
				"utf8",
			);
		}
		const enrolled = await run("init", source, created);
		expect(enrolled.status, `init stderr: ${enrolled.stderr}`).toBe(0);
		for (const relative of [SKILL_FILE, RAW_REFERENCE_FILE, STATE_TEMPLATE, VALIDATOR_RULES]) {
			await copyFile(join(CHECKOUT, relative), join(source, relative));
		}

		// The destination owner adds its own project content and its own record.
		const skillPath = join(created.destination, SKILL_FILE);
		await writeFile(skillPath, withDestinationRegion(await readFile(skillPath, "utf8")), "utf8");
		const registerPath = join(created.destination, DESTINATION_REGISTER);
		await mkdir(dirname(registerPath), { recursive: true });
		await writeFile(registerPath, DESTINATION_REGISTER_BODY, "utf8");

		const applied = await run("apply", source, created, NEXT_REVISION);
		expect(applied.status, `apply stderr: ${applied.stderr}`).toBe(0);

		// The core region is the source's current core, byte for byte.
		const deliveredSkill = await readFile(skillPath, "utf8");
		const sourceSkill = await readFile(join(source, SKILL_FILE), "utf8");
		expect(coreRegion(deliveredSkill)).toBe(coreRegion(sourceSkill));
		expect(coreRegion(deliveredSkill)).toContain("Verification contingency");
		expect(coreRegion(deliveredSkill)).toContain("unavailable");
		expect(coreRegion(deliveredSkill)).not.toContain(OLD_MARKER);

		// The destination's own project region survives the update.
		expect(deliveredSkill).toContain(DESTINATION_PROJECT_REGION.trim());

		// The shared knowledge files arrive in their declared modes.
		expect(await readFile(join(created.destination, RAW_REFERENCE_FILE), "utf8")).toBe(
			await readFile(join(source, RAW_REFERENCE_FILE), "utf8"),
		);
		for (const relative of [STATE_TEMPLATE, VALIDATOR_RULES]) {
			const delivered = await readFile(join(created.destination, relative), "utf8");
			expect(delivered).toBe(await readFile(join(source, relative), "utf8"));
			expect(delivered).not.toContain(OLD_MARKER);
		}
		expect(await readFile(join(created.destination, SHARED_WORKFLOW_FILE), "utf8")).toBe(
			await readFile(join(source, SHARED_WORKFLOW_FILE), "utf8"),
		);
		const guidance = await readFile(join(created.destination, DIAGNOSTIC_GUIDANCE_FILE), "utf8");
		expect(coreRegion(guidance)).toBe(coreRegion(await readFile(join(source, DIAGNOSTIC_GUIDANCE_FILE), "utf8")));

		// The destination's own record survives untouched, and no binding claims it.
		expect(await readFile(registerPath, "utf8")).toBe(DESTINATION_REGISTER_BODY);
		expect(await readFile(join(created.destination, ".aicore", "core.yaml"), "utf8")).not.toMatch(
			/^- source: incidents\//m,
		);

		// The destination's own reconciliation decision accepts the update: until it
		// clears its pending list, the destination is not current, and afterwards
		// the same payload verifies as current.
		const outstanding = await run("check", source, created, NEXT_REVISION);
		expect(outstanding.status).toBe(1);
		expect(outstanding.stderr).toMatch(/pending changes/);

		const bindingsPath = join(created.destination, ".aicore", "core.yaml");
		await writeFile(bindingsPath, clearPending(await readFile(bindingsPath, "utf8")), "utf8");
		const current = await run("check", source, created, NEXT_REVISION);
		expect(current.status, `check stderr: ${current.stderr}`).toBe(0);
		expect(current.stdout).toMatch(/current/);
	});
});
