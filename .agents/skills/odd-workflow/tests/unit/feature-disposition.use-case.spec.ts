import { describe, expect, it } from "vitest";
import { findingsFor, makeClosedRecord } from "#tests/support/feature-fixtures.ts";

describe("ValidateFeatures.execute closure disposition", () => {
	it("accepts a completed closure on the effective date", () => {
		expect(
			findingsFor(makeClosedRecord({ closed: "2026-11-24", disposition: "completed", taskStatus: "done" })),
		).toStrictEqual([]);
	});

	it("requires a disposition on a record closed on the effective date", () => {
		expect(findingsFor(makeClosedRecord({ closed: "2026-11-24", taskStatus: "done" }))).toStrictEqual([
			"closed feature needs exactly one Disposition line: completed, cancelled or superseded",
		]);
	});

	it("rejects a disposition value outside the three permitted ones", () => {
		expect(
			findingsFor(makeClosedRecord({ closed: "2026-11-24", disposition: "done", taskStatus: "done" })),
		).toStrictEqual(["Disposition must be completed, cancelled or superseded"]);
	});

	it("accepts a cancelled closure whose tasks are only partially complete, when the user authorized it", () => {
		expect(
			findingsFor(
				makeClosedRecord({
					closed: "2026-11-24",
					disposition: "cancelled",
					authorization: "The user authorized the cancellation of this work.",
				}),
			),
		).toStrictEqual([]);
	});

	it("requires recorded user authorization for a cancellation", () => {
		expect(findingsFor(makeClosedRecord({ closed: "2026-11-24", disposition: "cancelled" }))).toStrictEqual([
			"cancelled feature needs a Log entry recording explicit user authorization for the cancellation",
		]);
	});

	it("requires a replacement delivery or an obsolescence explanation for a superseded closure", () => {
		expect(
			findingsFor(makeClosedRecord({ closed: "2026-11-24", disposition: "superseded", taskStatus: "done" })),
		).toStrictEqual([
			"superseded feature needs a Superseded-by delivery reference or a Close entry explaining why its requirements are obsolete",
		]);
	});

	it("accepts a superseded closure that explains obsolescence instead of naming a replacement", () => {
		expect(
			findingsFor(
				makeClosedRecord({
					closed: "2026-11-24",
					disposition: "superseded",
					authorization: "The requirement is obsolete: the surface it governed no longer exists.",
				}),
			),
		).toStrictEqual([]);
	});

	it("accepts a superseded closure that names its replacement and leaves a requirement incomplete", () => {
		expect(
			findingsFor(
				makeClosedRecord({
					closed: "2026-11-24",
					disposition: "superseded",
					supersededBy: "2026-11-24 replacement delivery `af9dc60`",
				}),
			),
		).toStrictEqual([]);
	});

	it("does not require a disposition from a record closed before the effective date", () => {
		expect(findingsFor(makeClosedRecord({ closed: "2026-11-23", taskStatus: "done" }))).toStrictEqual([]);
	});

	it("requires a disposition from a closed record whose closure date cannot be read", () => {
		expect(findingsFor(makeClosedRecord({ closed: "2026-11-24T00:00:00Z", taskStatus: "done" }))).toStrictEqual([
			"closed feature needs exactly one Disposition line: completed, cancelled or superseded",
		]);
	});

	it("requires a disposition from a closed record whose closure date is not a real calendar date", () => {
		expect(findingsFor(makeClosedRecord({ closed: "2026-02-31", taskStatus: "done" }))).toStrictEqual([
			"closed feature needs exactly one Disposition line: completed, cancelled or superseded",
		]);
	});
});
