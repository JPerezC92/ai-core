/**
 * Integration: the source documents this checkout distributes stay on their own
 * unit's side of the development/incident split.
 *
 * Intent: a destination that installs the development unit alone receives zero
 * incident mentions, so every cleared baseline and development document is
 * refused when it names incident content, while the incident unit must name no
 * development skill it would not carry when selected alone. The walk uses the
 * same enumeration and registry parser the synchronizer uses, derived from
 * `distribution-clearance.json` rather than a copied list.
 */

import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { parseClearanceDocument, type ClearanceEntry } from "#domain/synchronization/clearance.ts";
import { BASELINE_UNIT } from "#domain/synchronization/constants.ts";
import { LocalFilesystemLayout } from "#infrastructure/synchronization/local-filesystem-layout.ts";

const CHECKOUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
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

/** Baseline documents also avoid incident-era ticket vocabulary. */
const BASELINE_TERMS: readonly RegExp[] = [...INCIDENT_TERMS, /\btickets?\b/i];

/** Documents the guard must always observe, so an empty scan cannot pass. */
const REQUIRED_DOCUMENTS: Readonly<Record<string, readonly string[]>> = {
	baseline: [
		".aicore/core/knowledge/agent-contract.md",
		".aicore/core/knowledge/agent-rules.md",
		".aicore/core/knowledge/agent-workflow.md",
	],
	development: [".aicore/core/odd/tasks/_template.md"],
	incident: [
		".aicore/core/knowledge/incident-handling.md",
		".aicore/core/knowledge/escalation-policy.md",
		".aicore/core/knowledge/diagnostics/symptoms.md",
	],
};

// The merge-mode row names the full-install instruction list in the source; its
// destination output is filtered per run, so the end-to-end journey proves zero
// incident mentions there while this guard covers the whole-file documents.
const MERGE_MODE = "merge";

/** Every cleared source path for one unit, expanding directory roots once. */
async function unitSources(
	entries: ReadonlyMap<string, ClearanceEntry>,
	unit: string,
): Promise<readonly { readonly path: string; readonly mode: string }[]> {
	const sources: { path: string; mode: string }[] = [];
	for (const [path, entry] of entries) {
		if (entry.unit !== unit) {
			continue;
		}
		if (entry.kind === "file") {
			sources.push({ path, mode: entry.mode });
			continue;
		}
		for (const relative of await layout.enumerateFilesUnder(join(CHECKOUT, path))) {
			sources.push({ path: path + relative, mode: entry.mode });
		}
	}
	return sources;
}

/** The development skills the registry clears, read from the registry itself. */
function developmentSkills(entries: ReadonlyMap<string, ClearanceEntry>): readonly string[] {
	const skills = new Set<string>();
	for (const [path, entry] of entries) {
		if (entry.unit !== "development" || !path.startsWith(".agents/skills/")) {
			continue;
		}
		const name = path.slice(".agents/skills/".length).split("/")[0];
		if (name !== undefined && name !== "") {
			skills.add(name);
		}
	}
	return [...skills].sort();
}

/** Every term one body matches, with line numbers, in a single read. */
function termOffenders(body: string, terms: readonly RegExp[]): string[] {
	const offenders: string[] = [];
	for (const [index, line] of body.split("\n").entries()) {
		for (const term of terms) {
			if (term.test(line)) {
				offenders.push(`${String(index + 1)}: ${line.trim()}`);
				break;
			}
		}
	}
	return offenders;
}

describe("the distributed source documents", () => {
	test("baseline and development documents name no incident content or development skill leaks into incident", async () => {
		const parsed = parseClearanceDocument(
			JSON.parse(await readFile(join(CHECKOUT, "distribution-clearance.json"), "utf8")),
		);
		expect(parsed.ok, parsed.ok ? "" : parsed.reason).toBe(true);
		if (!parsed.ok) {
			return;
		}
		const entries = parsed.entries;

		const baseline = await unitSources(entries, BASELINE_UNIT);
		const development = await unitSources(entries, "development");
		const incident = await unitSources(entries, "incident");
		for (const [unit, sources] of [
			[BASELINE_UNIT, baseline],
			["development", development],
			["incident", incident],
		] as const) {
			for (const required of REQUIRED_DOCUMENTS[unit] ?? []) {
				expect(
					sources.map((source) => source.path),
					`${required} must stay in the ${unit} unit`,
				).toContain(required);
			}
		}

		const skills = developmentSkills(entries);
		expect(skills).toContain("odd-workflow");

		const offenders: string[] = [];
		for (const source of [...baseline, ...development]) {
			if (source.mode === MERGE_MODE) {
				continue;
			}
			const body = await readFile(join(CHECKOUT, source.path), "utf8");
			const terms = source.path.startsWith(".aicore/core/knowledge/agent-") ? BASELINE_TERMS : INCIDENT_TERMS;
			for (const offender of termOffenders(body, terms)) {
				offenders.push(`${source.path}:${offender}`);
			}
		}
		for (const source of incident) {
			const body = await readFile(join(CHECKOUT, source.path), "utf8");
			for (const skill of skills) {
				if (body.includes(skill)) {
					offenders.push(`${source.path} names development skill ${skill}`);
				}
			}
		}

		expect(offenders).toEqual([]);
	});
});
