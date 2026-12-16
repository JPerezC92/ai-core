/**
 * Unit: the distribution unit a cleared record declares, and the rule that
 * turns a selection into the content a destination receives.
 *
 * Two facts belong here: the registry refuses a record that does not say which
 * unit it belongs to, and a selection always keeps the baseline while it
 * narrows the optional units. The registry text comes from the shared factory,
 * so each case reads the document shape a source root actually holds.
 */

import { describe, expect, test } from "vitest";

import { parseClearanceDocument, withinSelectedUnits } from "#domain/synchronization/clearance.ts";
import { makeClearanceLoad } from "#support/synchronization.factory.ts";

/** The registry a selection case reads, one record per unit. */
function selectionCase() {
	const clearance = makeClearanceLoad({
		"agent-rules.md": { mode: "raw", unit: "baseline" },
		"skills/review/": { mode: "raw", unit: "development" },
		"skills/incident/": { mode: "raw", unit: "incident" },
	});
	const entries = clearance.entries;
	if (entries === null) {
		throw new Error("the fixture registry must parse");
	}
	return entries;
}

describe("a cleared record declares its unit", () => {
	test("a file record without a unit is refused as malformed input", () => {
		const parsed = parseClearanceDocument({ schema: 2, cleared: { "notes.md": { mode: "raw" } } });

		expect(parsed.ok).toBe(false);
		const reason = parsed.ok ? "" : parsed.reason;
		expect(reason).toMatch(/cleared record for notes\.md declares no unit/);
		expect(reason).toMatch(/requires unit in baseline, development, incident/);
	});

	test("a file record naming an unknown unit is refused with the value it read", () => {
		const parsed = parseClearanceDocument({
			schema: 2,
			cleared: { "notes.md": { mode: "raw", unit: "operations" } },
		});

		expect(parsed.ok).toBe(false);
		expect(parsed.ok ? "" : parsed.reason).toMatch(/declares an unknown unit: "operations"/);
	});

	test("a directory root must declare its unit too", () => {
		const parsed = parseClearanceDocument({ schema: 2, cleared: { "skills/": { mode: "raw" } } });

		expect(parsed.ok).toBe(false);
		expect(parsed.ok ? "" : parsed.reason).toMatch(/cleared record for skills\/ declares no unit/);
	});
});

describe("a selection distributes the baseline and the chosen units", () => {
	test("the baseline travels whatever is selected", () => {
		const entries = selectionCase();

		expect(withinSelectedUnits("agent-rules.md", entries, ["development"])).toBe(true);
		expect(withinSelectedUnits("agent-rules.md", entries, ["incident"])).toBe(true);
		expect(withinSelectedUnits("agent-rules.md", entries, [])).toBe(true);
	});

	test("a unit that was not selected is left out, files under a root included", () => {
		const entries = selectionCase();

		expect(withinSelectedUnits("skills/review/SKILL.md", entries, ["development"])).toBe(true);
		expect(withinSelectedUnits("skills/incident/SKILL.md", entries, ["development"])).toBe(false);
		expect(withinSelectedUnits("skills/incident/SKILL.md", entries, ["development", "incident"])).toBe(true);
	});

	test("a path the registry does not clear is distributed by no selection", () => {
		const entries = selectionCase();

		expect(withinSelectedUnits("notes.md", entries, ["development", "incident"])).toBe(false);
	});
});

describe("omit_mcp_servers in cleared records", () => {
	test("a merge record parses omit_mcp_servers and defaults it to empty when absent", () => {
		const parsed = parseClearanceDocument({
			schema: 2,
			cleared: {
				".opencode/opencode.jsonc": {
					mode: "merge",
					unit: "baseline",
					omit_mcp_servers: ["local-only"],
				},
				"other.jsonc": {
					mode: "merge",
					unit: "baseline",
				},
			},
		});

		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.entries.get(".opencode/opencode.jsonc")).toMatchObject({
			mode: "merge",
			omitMcpServers: ["local-only"],
		});
		expect(parsed.entries.get("other.jsonc")).toMatchObject({
			mode: "merge",
			omitMcpServers: [],
		});
	});

	test("a raw record naming omit_mcp_servers is refused", () => {
		const parsed = parseClearanceDocument({
			schema: 2,
			cleared: {
				"notes.md": { mode: "raw", unit: "baseline", omit_mcp_servers: ["local-only"] },
			},
		});

		expect(parsed.ok).toBe(false);
		expect(parsed.ok ? "" : parsed.reason).toMatch(/may name omit_mcp_servers only in merge mode/);
	});

	test("a merge record with a non-array or empty-string omit_mcp_servers value is refused", () => {
		const nonArray = parseClearanceDocument({
			schema: 2,
			cleared: {
				".opencode/opencode.jsonc": { mode: "merge", unit: "baseline", omit_mcp_servers: "local-only" },
			},
		});
		expect(nonArray.ok).toBe(false);
		expect(nonArray.ok ? "" : nonArray.reason).toMatch(/has an invalid omit_mcp_servers list/);

		const emptyEntry = parseClearanceDocument({
			schema: 2,
			cleared: {
				".opencode/opencode.jsonc": { mode: "merge", unit: "baseline", omit_mcp_servers: ["local-only", ""] },
			},
		});
		expect(emptyEntry.ok).toBe(false);
		expect(emptyEntry.ok ? "" : emptyEntry.reason).toMatch(/has an invalid omit_mcp_servers list/);
	});
});
