/**
 * Unit: expanding cleared entries for one editor profile.
 *
 * One behavioral concern — the pure transformation `expandClearance` projects
 * per-editor destinations and delivery formats only onto the editor that
 * declared them (contract T2, T11).
 */

import { describe, expect, test } from "vitest";

import { expandClearance } from "#domain/synchronization/clearance.ts";
import { makeClearanceLoad } from "#support/synchronization.factory.ts";

describe("per-editor clearance expansion", () => {
	test("a cursor rule reaches the expansion of that editor only", () => {
		const loaded = makeClearanceLoad({
			".aicore/core/knowledge/agent-contract.md": {
				mode: "raw",
				unit: "development",
				editors: {
					opencode: { destination: ".aicore/core/knowledge/agent-contract.md" },
					cursor: { destination: ".cursor/rules/agent-contract.mdc", format: "cursor-rule" },
				},
			},
		});
		if (loaded.entries === null) {
			throw new Error("the fixture registry must parse");
		}

		const cursor = expandClearance(loaded.entries, new Map(), "cursor");
		const opencode = expandClearance(loaded.entries, new Map(), "opencode");

		expect(cursor.destinations.get(".aicore/core/knowledge/agent-contract.md")).toBe(
			".cursor/rules/agent-contract.mdc",
		);
		expect(cursor.formats.get(".aicore/core/knowledge/agent-contract.md")).toBe("cursor-rule");
		expect(opencode.destinations.get(".aicore/core/knowledge/agent-contract.md")).toBe(
			".aicore/core/knowledge/agent-contract.md",
		);
		expect(opencode.formats.size).toBe(0);
	});
});
