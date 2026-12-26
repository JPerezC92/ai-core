/**
 * Unit: reading the clearance registry for one editor.
 *
 * One behavioral concern — per-editor destinations and delivery formats reach
 * only the editor that declared them.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { makeClearanceLoad, makeClearanceStore, makeLayout, SOURCE_ROOT } from "#support/synchronization.factory.ts";

const RULE = ".aicore/core/knowledge/agent-contract.md";
const CURSOR_DESTINATION = ".cursor/rules/agent-contract.mdc";

describe("per-editor clearance expansion", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("a cursor rule reaches the expansion of that editor only", async () => {
		const clearance = makeClearanceStore(
			makeClearanceLoad({
				[RULE]: {
					mode: "raw",
					unit: "development",
					editors: {
						opencode: { destination: RULE },
						cursor: { destination: CURSOR_DESTINATION, format: "cursor-rule" },
					},
				},
			}),
		);
		const operation = new ReadClearanceModes({ clearance, layout: makeLayout() });

		const cursor = await operation.execute(SOURCE_ROOT, "cursor");
		const opencode = await operation.execute(SOURCE_ROOT, "opencode");

		expect(cursor.destinations.get(RULE)).toBe(CURSOR_DESTINATION);
		expect(cursor.formats.get(RULE)).toBe("cursor-rule");
		expect(opencode.destinations.get(RULE)).toBe(RULE);
		expect(opencode.formats.size).toBe(0);
	});
});
