import { describe, expect, it } from "vitest";
import { findingsFor, makeRecordWithIdentifier } from "#tests/support/feature-fixtures.ts";

describe("ValidateFeatures.execute Log identifier encoding", () => {
	it("rejects a non-ASCII decimal identifier with a named finding", () => {
		expect(findingsFor(makeRecordWithIdentifier("٢"))).toStrictEqual([
			"Log entry identifier must use ASCII digits: - L٢ — a later entry",
		]);
	});

	it("keeps accepting an ASCII identifier", () => {
		expect(findingsFor(makeRecordWithIdentifier("2"))).toStrictEqual([]);
	});

	it("still reports a non-ascending ASCII sequence", () => {
		const document = makeRecordWithIdentifier("0");
		expect(findingsFor(document)).toStrictEqual(["Log entry identifiers must ascend strictly: L0 follows L1"]);
	});
});
