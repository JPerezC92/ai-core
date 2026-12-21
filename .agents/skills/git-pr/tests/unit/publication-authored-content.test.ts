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

	it("accepts a 72-character title and refuses 73 characters", () => {
		const exact72 = `feat(review): ${"a".repeat(58)}`;
		expect(exact72.length).toBe(72);
		expect(refusePublication({ ...makeCreationPublication(), title: exact72 })).toBe("");
		expect(refusePublication({ ...makeCreationPublication(), title: `${exact72}a` })).toBe("INPUT_INVALID");
	});

	it("requires the breaking title mark and breakingChanges to appear together", () => {
		const breaking = {
			description: "The publication schema changes incompatibly.",
			migration: "Rewrite the input with schemaVersion 2 fields.",
		};
		expect(
			refusePublication({
				...makeCreationPublication(),
				title: "feat(review)!: simplify pull request publication",
			}),
		).toBe("INPUT_INVALID");
		expect(
			refusePublication({
				...makeCreationPublication(),
				breakingChanges: breaking,
			}),
		).toBe("INPUT_INVALID");
		expect(
			refusePublication({
				...makeCreationPublication(),
				title: "feat(review)!: simplify pull request publication",
				breakingChanges: breaking,
			}),
		).toBe("");
		expect(
			refusePublication({
				...makeCreationPublication(),
				title: "fix(review): handle old )!: markers in summaries",
			}),
		).toBe("");
		expect(
			refusePublication({
				...makeCreationPublication(),
				title: "fix(review): handle old )!: markers in summaries",
				breakingChanges: breaking,
			}),
		).toBe("INPUT_INVALID");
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

	it("requires one or two unique why paragraphs", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, why: [] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, why: ["one", "one"] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, why: ["one", "two"] })).toBe("");
		expect(refusePublication({ ...base, why: ["one", "two", "three"] })).toBe("INPUT_INVALID");
	});

	it("requires one to five unique what-changed bullets", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, whatChanged: [] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, whatChanged: ["one", "one"] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, whatChanged: ["one", "two", "three", "four", "five"] })).toBe("");
		expect(refusePublication({ ...base, whatChanged: ["one", "two", "three", "four", "five", "six"] })).toBe(
			"INPUT_INVALID",
		);
	});

	it("requires before and after lines", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, beforeAfter: { before: " ", after: "after" } })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, beforeAfter: { before: "before", after: "after" } })).toBe("");
	});

	it("accepts low, medium or high change risk with a summary and refuses other levels", () => {
		const base = makeCreationPublication();
		for (const level of ["low", "medium", "high"] as const) {
			expect(refusePublication({ ...base, risk: { level, summary: "Bounded change." } })).toBe("");
		}
		expect(
			refusePublication({
				...base,
				risk: { level: "critical" as "low", summary: "Bounded change." },
			}),
		).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, risk: { level: "low", summary: " " } })).toBe("INPUT_INVALID");
	});

	it("accepts optional related issues only in Closes/Relates to form and non-empty unique actions", () => {
		const base = makeCreationPublication();
		expect(refusePublication({ ...base, relatedIssues: ["Closes #12", "Relates to #34"] })).toBe("");
		expect(refusePublication({ ...base, relatedIssues: ["Fixes #12"] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, relatedIssues: ["Closes #12", "Closes #12"] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, relatedIssues: [] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, followUpActions: ["Run apply in enrolled destinations."] })).toBe("");
		expect(refusePublication({ ...base, followUpActions: ["same", "same"] })).toBe("INPUT_INVALID");
		expect(refusePublication({ ...base, followUpActions: [] })).toBe("INPUT_INVALID");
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
