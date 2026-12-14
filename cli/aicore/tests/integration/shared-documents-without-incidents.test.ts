/**
 * Integration: the source documents this checkout distributes stay on their own
 * unit's side of the development/incident split.
 *
 * Intent: a destination that installs the development unit alone must not receive
 * a pointer into incident content it does not hold, so every baseline document the
 * registry clears is refused when it names the incident skill, the escalation
 * policy or the diagnostic catalogs. The incident unit must likewise name no
 * development skill it would not carry when selected alone.
 */

import { readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { parseClearanceDocument } from "#domain/synchronization/clearance.ts";
import { BASELINE_UNIT } from "#domain/synchronization/constants.ts";

const CHECKOUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

/** Names only incident-unit content uses, so a shared document must not carry one. */
const INCIDENT_NAMES = ["incident-workflow", "escalation-policy", "diagnostics/"] as const;

/** Development skills the incident unit must not depend on. */
const DEVELOPMENT_SKILLS = [
	"git-branch-name",
	"git-commit",
	"git-pr",
	"git-pr-workflow",
	"code-review",
	"dependency-review",
	"visual-review",
	"instruction-conflict-review",
	"odd-workflow",
	"op-agent-creator",
	"op-model",
	"op-skill-creator",
] as const;

/** The always-loaded shared documents the register-first law was moved out of. */
const SHARED_DOCUMENTS = [
	".aicore/core/knowledge/agent-contract.md",
	".aicore/core/knowledge/agent-rules.md",
	".aicore/core/knowledge/agent-workflow.md",
] as const;

/** Incident-unit documents that carry the moved law and its symptom classes. */
const INCIDENT_DOCUMENTS = [
	".aicore/core/knowledge/incident-handling.md",
	".aicore/core/knowledge/escalation-policy.md",
	".aicore/core/knowledge/diagnostics/symptoms.md",
] as const;

/** Whether a source path is excluded from the distribution set. */
function excludedFromDistribution(path: string): boolean {
	return (
		path.split("/").includes("node_modules") ||
		path.split("/").includes(".git") ||
		path.split("/").includes("__pycache__") ||
		path.endsWith(".pyc")
	);
}

/** Every source file the registry covers for one unit, expanding directory roots. */
async function unitSources(unit: string): Promise<string[]> {
	const parsed = parseClearanceDocument(
		JSON.parse(await readFile(join(CHECKOUT, "distribution-clearance.json"), "utf8")),
	);
	expect(parsed.ok, parsed.ok ? "" : parsed.reason).toBe(true);
	if (!parsed.ok) {
		return [];
	}
	const sources: string[] = [];
	for (const [path, entry] of parsed.entries) {
		if (entry.unit !== unit) {
			continue;
		}
		if (entry.kind === "file") {
			sources.push(path);
			continue;
		}
		const directory = join(CHECKOUT, path);
		const entries = await readdir(directory, { recursive: true, withFileTypes: true });
		for (const entry of entries) {
			if (!entry.isFile() || entry.parentPath === undefined) {
				continue;
			}
			const relativePath = relative(directory, join(entry.parentPath, entry.name)).split("\\").join("/");
			if (excludedFromDistribution(relativePath)) {
				continue;
			}
			sources.push(`${path}${relativePath}`);
		}
	}
	return sources;
}

describe("the distributed source documents", () => {
	test("the baseline documents name no incident-unit content", async () => {
		const sources = await unitSources(BASELINE_UNIT);
		// A guard over an empty or shrunken set would pass without observing anything.
		for (const shared of SHARED_DOCUMENTS) {
			expect(sources, `${shared} must stay a baseline document`).toContain(shared);
		}

		const offenders: string[] = [];
		for (const source of sources) {
			const body = await readFile(join(CHECKOUT, source), "utf8");
			for (const name of INCIDENT_NAMES) {
				if (body.includes(name)) {
					offenders.push(`${source} names ${name}`);
				}
			}
		}

		expect(offenders).toEqual([]);
	});

	test("the incident unit names no development skill", async () => {
		const sources = await unitSources("incident");
		for (const document of INCIDENT_DOCUMENTS) {
			expect(sources, `${document} must stay an incident document`).toContain(document);
		}

		const offenders: string[] = [];
		for (const source of sources) {
			const body = await readFile(join(CHECKOUT, source), "utf8");
			for (const skill of DEVELOPMENT_SKILLS) {
				if (body.includes(skill)) {
					offenders.push(`${source} names ${skill}`);
				}
			}
		}

		expect(offenders).toEqual([]);
	});
});
