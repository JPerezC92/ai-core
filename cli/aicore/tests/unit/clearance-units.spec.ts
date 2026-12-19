/**
 * Unit: the rule that turns a unit selection into the content a destination
 * receives.
 *
 * One behavioral concern — the pure domain rule `withinSelectedUnits` always
 * keeps the baseline while narrowing optional units, and never widens past
 * what the registry clears (contract T2, T11).
 */

import { describe, expect, test } from "vitest";

import { withinSelectedUnits } from "#domain/synchronization/clearance.ts";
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
