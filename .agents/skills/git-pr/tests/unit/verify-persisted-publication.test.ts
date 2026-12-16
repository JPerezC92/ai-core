import { describe, expect, it } from "vitest";

import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import type { Publication } from "#scripts/pr_content/domain/records.ts";
import { VerifyPersistedPublication } from "#scripts/pr_verification/application/verify_persisted_publication.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { PersistedCapture } from "#scripts/pr_verification/domain/records.ts";
import { decodePersistedCapture } from "#scripts/pr_verification/infrastructure/adapters/pr_capture.ts";
import {
	makeCreationPublication,
	makeReviewPublication,
	makeSingleStagePublication,
	TITLE,
} from "#tests/support/publication-fixtures.ts";
import {
	FIXTURE_HEAD_SHA,
	makeAttributionLine,
	makePersistedCapture,
	makeSingleStageCapture,
	makeSyntheticPolicy,
} from "#tests/support/verification-fixtures.ts";

function runVerify(options: {
	publication?: Publication;
	capture?: unknown;
	expectedPrNumber?: number;
	expectedHead?: string;
	policy?: ReturnType<typeof makeSyntheticPolicy>;
}) {
	const publication = options.publication ?? makeSingleStagePublication();
	const rawCapture = options.capture ?? makeSingleStageCapture(publication, 42);
	const operation = new VerifyPersistedPublication(
		() => publication,
		renderPublication,
		() => decodePersistedCapture(rawCapture),
		() => options.policy ?? makeSyntheticPolicy(),
	);
	return operation.execute({
		inputPath: "pr-publication.json",
		policyPath: "policy.json",
		...(options.expectedPrNumber === undefined ? {} : { expectedPrNumber: options.expectedPrNumber }),
		...(options.expectedHead === undefined ? {} : { expectedHead: options.expectedHead }),
	});
}

describe("VerifyPersistedPublication.execute", () => {
	it("verifies a single-stage persisted capture with pinned --pr and extra GitHub metadata fields", () => {
		const publication = makeSingleStagePublication();
		const capture = {
			...makeSingleStageCapture(publication, 42),
			url: "https://example.invalid/org/repo/pull/42",
			files: [{ path: "README.md" }],
		};

		const result = runVerify({ publication, capture, expectedPrNumber: 42 });

		expect(result).toEqual({
			status: "verified",
			command: "verify",
			prNumber: 42,
			headSha: FIXTURE_HEAD_SHA,
			baseRefName: "main",
			title: TITLE,
			matches: [],
		});
	});

	it("rejects a persisted capture whose title differs from the publication JSON", () => {
		const publication = makeSingleStagePublication();
		const capture = makeSingleStageCapture(publication, 42, { title: "fix(review): drifted remote title" });

		const result = runVerify({ publication, capture, expectedPrNumber: 42 });

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "READBACK_DIVERGED",
			message: "persisted title differs from the publication input",
		});
	});

	it("rejects a persisted capture whose state is not OPEN", () => {
		const publication = makeSingleStagePublication();
		const capture = makeSingleStageCapture(publication, 42, { state: "CLOSED" });

		const result = runVerify({ publication, capture });

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "READBACK_DIVERGED",
			message: "persisted pull request state must be OPEN",
		});
	});

	it("rejects a persisted capture whose headRefOid, baseRefName, number or body diverges", () => {
		const publication = makeReviewPublication();
		const divergences: Array<{ name: string; overrides: Partial<PersistedCapture> }> = [
			{ name: "headRefOid", overrides: { headRefOid: "d".repeat(40) } },
			{ name: "baseRefName", overrides: { baseRefName: "release" } },
			{ name: "number", overrides: { number: 99 } },
			{ name: "body", overrides: { body: "Changed remotely\n" } },
		];

		for (const item of divergences) {
			const result = runVerify({
				publication,
				capture: makePersistedCapture(publication, item.overrides),
			});

			expect(result, item.name).toBeInstanceOf(VerificationError);
			expect(result, item.name).toMatchObject({ code: "READBACK_DIVERGED" });
		}
	});

	it("rejects when --pr conflicts with review.prNumber in the publication JSON", () => {
		const publication = makeReviewPublication();
		const result = runVerify({
			publication,
			capture: makePersistedCapture(publication),
			expectedPrNumber: 99,
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({ code: "READBACK_DIVERGED" });
	});

	it("rejects a persisted capture carrying an attribution match in the rendered body", () => {
		const policy = makeSyntheticPolicy();
		const publication: Publication = {
			...makeSingleStagePublication(),
			summary: [makeAttributionLine(policy)],
		};
		const capture = makeSingleStageCapture(publication, 42);

		// Render wraps summaries as `- <escaped>`, so put attribution directly on a line via a custom policy marker.
		const bulletPolicy = { ...policy, markers: [`- ${policy.markers[0]!}`] };
		const result = runVerify({ publication, capture, policy: bulletPolicy });

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "ATTRIBUTION_DETECTED",
			details: {
				pr_number: 42,
				head_sha: FIXTURE_HEAD_SHA,
				matches: [
					{
						surface: "pr-body",
						source: "PR #42 body",
						path: null,
						marker: bulletPolicy.markers[0],
						identity: bulletPolicy.identities[0],
					},
				],
			},
		});
	});

	it("requires --head when verifying a draft publication without a review record", () => {
		const publication = makeCreationPublication();
		const capture = makePersistedCapture(publication, { number: 7, headRefOid: FIXTURE_HEAD_SHA });

		const withoutHead = runVerify({ publication, capture });
		expect(withoutHead).toBeInstanceOf(VerificationError);
		expect(withoutHead).toMatchObject({ code: "INPUT_INVALID" });

		const withHead = runVerify({ publication, capture, expectedHead: FIXTURE_HEAD_SHA });
		expect(withHead).toMatchObject({ status: "verified", prNumber: 7, headSha: FIXTURE_HEAD_SHA });
	});

	it("rejects a capture that is missing required fields or is not an object", () => {
		expect(runVerify({ capture: "not an object" })).toMatchObject({ code: "READBACK_DIVERGED" });
		const missingTitle = { ...makeSingleStageCapture(), title: undefined };
		expect(runVerify({ capture: missingTitle })).toMatchObject({ code: "READBACK_DIVERGED" });
	});
});
