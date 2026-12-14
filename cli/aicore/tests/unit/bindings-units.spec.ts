/**
 * Unit: the units an inventory records.
 *
 * One behavioral concern — a destination's inventory states which optional
 * units it receives: an inventory that states none keeps receiving every unit,
 * a narrowed selection is read back exactly, and a declaration the schema does
 * not define is refused rather than guessed. The persisted shape is projected
 * here too, because writing a full selection must leave an existing inventory
 * shape untouched.
 */

import { describe, expect, test } from "vitest";

import { bindingsRecord, parseBindingsDocument } from "#domain/synchronization/bindings.ts";
import { SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import { makeBindingsDocument } from "#support/synchronization.factory.ts";

/** Parse one hand-written inventory document. */
function parse(data: unknown) {
	return parseBindingsDocument(data);
}

describe("reading the recorded units", () => {
	test("an inventory that states no units receives every selectable unit", () => {
		const document = parse({ schema: 1, bindings: [] });

		expect(document?.units).toEqual([...SELECTABLE_UNITS]);
	});

	test("a narrowed selection is read back as recorded", () => {
		const document = parse({ schema: 1, units: ["incident"], bindings: [] });

		expect(document?.units).toEqual(["incident"]);
	});

	test("the recorded units are normalized to contract order", () => {
		const document = parse({ schema: 1, units: ["incident", "development"], bindings: [] });

		expect(document?.units).toEqual(["development", "incident"]);
	});

	test("an empty selection means the baseline alone", () => {
		const document = parse({ schema: 1, units: [], bindings: [] });

		expect(document?.units).toEqual([]);
	});

	test("the baseline is not a selectable unit, so it is refused in an inventory", () => {
		expect(parse({ schema: 1, units: ["baseline"], bindings: [] })).toBeNull();
	});

	test("an unknown unit is refused instead of being dropped", () => {
		expect(parse({ schema: 1, units: ["operations"], bindings: [] })).toBeNull();
	});

	test("a repeated unit is refused as a malformed selection", () => {
		expect(parse({ schema: 1, units: ["development", "development"], bindings: [] })).toBeNull();
	});

	test("a unit list of the wrong shape is refused", () => {
		expect(parse({ schema: 1, units: "development", bindings: [] })).toBeNull();
	});
});

describe("writing the recorded units", () => {
	test("a full selection writes no units field, keeping the inventory shape", () => {
		const record = bindingsRecord(makeBindingsDocument());

		expect(record.units).toBe(undefined);
		expect(Object.hasOwn(record, "units")).toBe(false);
	});

	test("a narrowed selection is written exactly as selected", () => {
		const record = bindingsRecord(makeBindingsDocument({ units: ["development"] }));

		expect(record.units).toEqual(["development"]);
	});
});
