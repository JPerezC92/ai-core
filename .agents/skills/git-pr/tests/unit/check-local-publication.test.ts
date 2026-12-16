import { describe, expect, it } from "vitest";

import type { Publication } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import { CheckLocalPublication } from "#scripts/pr_verification/application/check_local_publication.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { LocalInventory } from "#scripts/pr_verification/domain/records.ts";
import { makeReviewPublication, makeSingleStagePublication } from "#tests/support/publication-fixtures.ts";
import {
	FIXTURE_HEAD_SHA,
	makeAttributionLine,
	makeLocalInventory,
	makeSyntheticPolicy,
} from "#tests/support/verification-fixtures.ts";

function makeInventoryCollector(result?: LocalInventory | VerificationError) {
	return {
		execute(prNumber: number | null, base: string): LocalInventory | VerificationError {
			if (result !== undefined) return result;
			return makeLocalInventory({ prNumber, base });
		},
	};
}

describe("CheckLocalPublication.execute", () => {
	it("passes a clean single-stage publication with null pr_number and matching on-disk body", () => {
		const publication = makeSingleStagePublication();
		const renderedBody = renderPublication(publication);
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(),
			() => renderedBody,
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
			bodyPath: "pr-body.md",
		});

		expect(result).toEqual({
			status: "clean",
			command: "check-local",
			pr_number: null,
			head_sha: FIXTURE_HEAD_SHA,
			base: "origin/main",
			matches: [],
			exclusions: [],
		});
	});

	it("passes a publication with prNumber and skips on-disk body check when bodyPath is omitted", () => {
		const publication = makeReviewPublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(),
			() => {
				throw new Error("should not read body file when bodyPath is omitted");
			},
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ status: "clean", command: "check-local", pr_number: 12, matches: [] });
	});

	it("rejects a stale on-disk body file that differs from the publication input", () => {
		const publication = makeSingleStagePublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(),
			() => "## Summary\n\n- stale body\n",
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
			bodyPath: "pr-body.md",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({ code: "BODY_STALE" });
	});

	it("rejects when local HEAD does not match review.headSha in the publication input", () => {
		const publication = makeSingleStagePublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(makeLocalInventory({ headSha: "d".repeat(40) })),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({ code: "HEAD_MISMATCH" });
	});

	it("detects an attribution match in a commit message or changed file in memory", () => {
		const policy = makeSyntheticPolicy();
		const attribution = makeAttributionLine(policy);
		const publication: Publication = makeSingleStagePublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => policy,
			makeInventoryCollector(makeLocalInventory({ commitMessage: `feat(review): test\n\n${attribution}` })),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "ATTRIBUTION_DETECTED",
			details: {
				pr_number: null,
				head_sha: FIXTURE_HEAD_SHA,
				matches: [
					{
						surface: "commit-message",
						source: FIXTURE_HEAD_SHA,
						path: null,
						line: 3,
						marker: policy.markers[0],
						identity: policy.identities[0],
					},
				],
			},
		});
	});

	it("propagates a rejection returned by the local inventory collector", () => {
		const publication = makeSingleStagePublication();
		const failure = new VerificationError(
			"GIT_COMMIT_RANGE_EMPTY",
			"the commit range between base and HEAD is empty",
		);
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(failure),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBe(failure);
	});
});
