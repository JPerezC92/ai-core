import { describe, expect, it } from "vitest";

import type { FindingLevel } from "#scripts/pr_content/domain/records.ts";
import {
	makeAdvisoryFinding,
	makeDecision,
	makeReviewPublication,
	makeSingleStagePublication,
	refusePublication,
} from "#tests/support/publication-fixtures.ts";

describe("finding identities and decisions", () => {
	it("refuses findings whose identifiers are not sequential", () => {
		const base = makeSingleStagePublication();
		const finding = makeAdvisoryFinding({ id: "F2" });
		expect(
			refusePublication({
				...base,
				review: { ...base.review!, findings: [finding] },
			}),
		).toBe("INPUT_INVALID");
	});

	it("refuses a finding without a human-readable summary", () => {
		const base = makeSingleStagePublication();
		expect(
			refusePublication({
				...base,
				review: { ...base.review!, findings: [makeAdvisoryFinding({ summary: " " })] },
			}),
		).toBe("INPUT_INVALID");
	});

	it("allows the low level only on an advisory finding", () => {
		const base = makeSingleStagePublication();
		expect(
			refusePublication({
				...base,
				review: { ...base.review!, findings: [makeAdvisoryFinding({ level: "low" })] },
			}),
		).toBe("");
		expect(
			refusePublication({
				...base,
				review: {
					...base.review!,
					findings: [makeAdvisoryFinding({ severity: "BLOCK", level: "low" })],
				},
			}),
		).toBe("INPUT_INVALID");
		expect(
			refusePublication({
				...base,
				review: {
					...base.review!,
					findings: [makeAdvisoryFinding({ level: "high" as FindingLevel })],
				},
			}),
		).toBe("INPUT_INVALID");
	});

	it("refuses a deferred finding without a deferral decision", () => {
		const base = makeSingleStagePublication();
		expect(
			refusePublication({
				...base,
				review: { ...base.review!, findings: [makeAdvisoryFinding({ status: "DEFERRED" })] },
			}),
		).toBe("INPUT_INVALID");
	});

	it("refuses a deferral without a destination or with an unverifiable destination", () => {
		const base = makeSingleStagePublication();
		const withoutDestination = makeDecision({ statement: "deferred", evidence: "instruction" });
		const withoutIdentifier = makeDecision({ destination: "docs/debt.md" });
		const withoutRegister = makeDecision({ destination: "DEBT-070" });
		const unsafePath = makeDecision({ destination: "../debt.md (DEBT-070)" });
		for (const deferral of [withoutDestination, withoutIdentifier, withoutRegister, unsafePath]) {
			expect(
				refusePublication({
					...base,
					review: { ...base.review!, findings: [makeAdvisoryFinding({ status: "DEFERRED", deferral })] },
				}),
			).toBe("INPUT_INVALID");
		}
	});

	it("refuses an acceptance on a blocking finding", () => {
		const base = makeSingleStagePublication();
		expect(
			refusePublication({
				...base,
				review: {
					...base.review!,
					findings: [makeAdvisoryFinding({ severity: "BLOCK", acceptance: makeDecision() })],
				},
			}),
		).toBe("INPUT_INVALID");
	});

	it("accepts a deferred finding whose deferral names the register path and debt identifier", () => {
		const base = makeReviewPublication();
		const deferral = makeDecision({ actor: "user", destination: "docs/debt.md (DEBT-070)" });
		expect(
			refusePublication({
				...base,
				review: {
					...base.review!,
					findings: [makeAdvisoryFinding({ status: "DEFERRED", deferral, acceptance: deferral })],
					verdict: { kind: "ADVISORY", basis: "user 2026-11-20" },
				},
			}),
		).toBe("");
	});
});
