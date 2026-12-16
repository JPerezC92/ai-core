import { describe, expect, it } from "vitest";

import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import type { Publication } from "#scripts/pr_content/domain/records.ts";
import { CheckLocalPublication } from "#scripts/pr_verification/application/check_local_publication.ts";
import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import { makeReviewPublication, makeSingleStagePublication } from "#tests/support/publication-fixtures.ts";
import { FIXTURE_HEAD_SHA, makeAttributionLine, makeSyntheticPolicy } from "#tests/support/verification-fixtures.ts";

const ANCESTOR = "b".repeat(40);
const BASE_COMMIT = "c".repeat(40);

function makeGitReader(
	overrides: { head?: string; commitMessage?: string; fileContent?: string; filePath?: string } = {},
): GitInventoryPort {
	const head = overrides.head ?? FIXTURE_HEAD_SHA;
	const filePath = overrides.filePath ?? "src/feature.ts";
	return {
		resolveCommit(revision: string) {
			if (revision === "HEAD") return head;
			if (revision === "origin/main") return BASE_COMMIT;
			return null;
		},
		mergeBase: () => ANCESTOR,
		listCommits: () => [head],
		readMessage: () => overrides.commitMessage ?? "feat(review): prepare publication",
		listChangedPaths: () => [filePath],
		listDeletedPaths: () => [],
		listBinaryPaths: () => [],
		readFile: () => overrides.fileContent ?? "export const ok = true;\n",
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
			makeGitReader(),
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
			makeGitReader(),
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
			makeGitReader(),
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
			makeGitReader({ head: "d".repeat(40) }),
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
			makeGitReader({ commitMessage: `feat(review): test\n\n${attribution}` }),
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
});
