/**
 * Unit: the OpenCode configuration merge filters instructions for undelivered paths.
 *
 * A cleared path left out by unit selection or a destination exclusion is never
 * delivered, so the destination's instructions list must not keep pointing at it.
 * The same filter feeds the merge and its containment comparison, so a write is
 * never followed by drift.
 */

import { describe, expect, test } from "vitest";

import { isMerged, mergeTopLevel } from "#domain/synchronization/merge.ts";
import { parseJsoncObject } from "#domain/synchronization/jsonc.ts";

const SOURCE = `{
  "instructions": ["a.md", "b.md", "c.md"],
  "theme": "dark"
}`;

function instructionsOf(text: string): unknown {
	return parseJsoncObject(text)?.value["instructions"];
}

describe("top-level merge with omitted instructions", () => {
	test("an existing instructions list drops the omitted destination path and keeps the rest", () => {
		const destination = `{
  "instructions": ["local.md"],
  "destinationOnly": true
}`;

		const merged = mergeTopLevel(SOURCE, destination, "project", new Set(), new Set(["b.md"]));

		expect(merged).not.toBeNull();
		const parsed = parseJsoncObject(merged ?? "");
		expect(parsed?.value["instructions"]).toEqual(["a.md", "c.md"]);
		expect(parsed?.value["destinationOnly"]).toBe(true);
		expect(parsed?.value["theme"]).toBe("dark");
	});

	test("a destination without instructions receives the filtered list", () => {
		const merged = mergeTopLevel(SOURCE, "{}", "project", new Set(), new Set(["b.md"]));

		expect(instructionsOf(merged ?? "")).toEqual(["a.md", "c.md"]);
	});

	test("containment compares against the filtered list, not the source list", () => {
		const merged = mergeTopLevel(SOURCE, "{}", "project", new Set(), new Set(["b.md"]));

		expect(isMerged(SOURCE, merged ?? "", "project", new Set(), new Set(["b.md"]))).toBe(true);
		expect(isMerged(SOURCE, merged ?? "", "project")).toBe(false);
	});
});
