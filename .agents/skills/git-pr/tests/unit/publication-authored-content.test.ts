import { describe, expect, it } from "vitest";

import {
	makeCreationPublication,
	makeReviewPublication,
	refusePublication,
} from "#tests/support/publication-fixtures.ts";

describe("authored content rules", () => {
	it("refuses a title that is not a conventional one", () => {
		expect(
			refusePublication({ ...makeCreationPublication(), title: "Adds the review preparation commands." }),
		).toBe("INPUT_INVALID");
	});

	it("accepts a 72-character title and a breaking-change exclamation mark, and refuses 73 characters", () => {
		const exact72 = `feat(review): ${"a".repeat(58)}`;
		expect(exact72.length).toBe(72);
		expect(refusePublication({ ...makeCreationPublication(), title: exact72 })).toBe("");
		expect(refusePublication({ ...makeCreationPublication(), title: `${exact72}a` })).toBe("INPUT_INVALID");
		expect(
			refusePublication({
				...makeCreationPublication(),
				title: "feat(review)!: simplify pull request publication",
			}),
		).toBe("");
	});

	it("accepts a review publication without prNumber so verified evidence publishes in one stage", () => {
		const base = makeReviewPublication();
		const { prNumber: _omitted, ...reviewWithoutPr } = base.review!;
		expect(
			refusePublication({
				...base,
				review: reviewWithoutPr,
			}),
		).toBe("");
	});

	it("refuses a review publication with a non-positive or fractional prNumber", () => {
		const base = makeReviewPublication();
		expect(refusePublication({ ...base, review: { ...base.review!, prNumber: 0 } })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, review: { ...base.review!, prNumber: 1.5 } })).toBe("INPUT_INVALID");
	});

	it("refuses more than three summary bullets", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, summary: ["one", "two", "three", "four"] })).toBe("INPUT_INVALID");
	});

	it("refuses a duplicated test-plan item", () => {
		const base = makeCreationPublication();
		expect(
			refusePublication({
				...base,
				testPlan: [
					{ text: "same", status: "PENDING" },
					{ text: "same", status: "PENDING" },
				],
			}),
		).toBe("INPUT_INVALID");
	});

	it("refuses fewer than two test-plan items", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, testPlan: [{ text: "only", status: "PENDING" }] })).toBe("INPUT_INVALID");
	});
});
