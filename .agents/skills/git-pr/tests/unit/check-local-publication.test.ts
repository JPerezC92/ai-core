import { describe, expect, it } from "vitest";

import type { Publication } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import { CheckLocalPublication } from "#scripts/pr_verification/application/check_local_publication.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { LocalInventory } from "#scripts/pr_verification/domain/records.ts";
import {
	makeAdvisoryFinding,
	makeDecision,
	makeReviewPublication,
	makeSingleStagePublication,
} from "#tests/support/publication-fixtures.ts";
import {
	FIXTURE_HEAD_SHA,
	makeAttributionLine,
	makeLocalInventory,
	makeSyntheticPolicy,
} from "#tests/support/verification-fixtures.ts";

function makeInventoryCollector(
	result?: LocalInventory | VerificationError,
	registers: ReadonlyMap<string, string> = new Map(),
) {
	return {
		execute(prNumber: number | null, base: string): LocalInventory | VerificationError {
			if (result !== undefined) return result;
			return makeLocalInventory({ prNumber, base });
		},
		readCommittedFile(_commit: string, path: string): string | null {
			return registers.get(path) ?? null;
		},
	};
}

function deferredPublication(): Publication {
	const base = makeSingleStagePublication();
	const deferral = makeDecision({
		actor: "user",
		statement: "Defer the legacy inventory migration.",
		destination: "docs/debt.md (DEBT-066)",
	});
	return {
		...base,
		review: {
			...base.review!,
			findings: [makeAdvisoryFinding({ status: "DEFERRED", deferral, acceptance: deferral })],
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

describe("CheckLocalPublication naming verification", () => {
	it("passes when the branch and every non-merge commit subject follow the standard", () => {
		const publication = makeSingleStagePublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(
				makeLocalInventory({
					branch: "feat/git-pr/harden-naming-standard",
					nonMergeSubjects: [
						"feat(git-pr): validate branch and commit naming",
						"docs(git-pr): document the naming standard",
					],
				}),
			),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ status: "clean", command: "check-local" });
	});

	it("refuses a branch outside the type/scope/description standard with BRANCH_NAME_INVALID", () => {
		for (const branch of [
			"inf/standardize-branch-names",
			"fix/mcp-portable-launch",
			"chore/repo/deliver-pending-worktree-2026-12-11",
			"feat/git-pr/validate-branch.patch",
		]) {
			const publication = makeSingleStagePublication();
			const operation = new CheckLocalPublication(
				() => publication,
				renderPublication,
				() => makeSyntheticPolicy(),
				makeInventoryCollector(makeLocalInventory({ branch })),
				() => renderPublication(publication),
			);

			const result = operation.execute({
				inputPath: "pr-publication.json",
				base: "origin/main",
				policyPath: "policy.json",
			});

			expect(result).toBeInstanceOf(VerificationError);
			expect(result).toMatchObject({ code: "BRANCH_NAME_INVALID" });
		}
	});

	it("refuses a detached HEAD with BRANCH_NAME_INVALID", () => {
		const publication = makeSingleStagePublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(makeLocalInventory({ branch: null })),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "BRANCH_NAME_INVALID",
			message: "a checked-out branch named type/scope/description is required",
		});
	});

	it("refuses a non-conforming non-merge commit subject with COMMIT_SUBJECT_INVALID", () => {
		for (const subject of [
			"",
			"feat(git-pr): this commit subject deliberately exceeds the seventy-two character limit",
			"feat: missing scope",
			"fix(git-pr): Trailing period.",
			"fix(git-pr): Uppercase start",
		]) {
			const publication = makeSingleStagePublication();
			const operation = new CheckLocalPublication(
				() => publication,
				renderPublication,
				() => makeSyntheticPolicy(),
				makeInventoryCollector(
					makeLocalInventory({
						nonMergeSubjects: ["feat(git-pr): validate branch and commit naming", subject],
					}),
				),
				() => renderPublication(publication),
			);

			const result = operation.execute({
				inputPath: "pr-publication.json",
				base: "origin/main",
				policyPath: "policy.json",
			});

			expect(result).toBeInstanceOf(VerificationError);
			expect(result).toMatchObject({ code: "COMMIT_SUBJECT_INVALID" });
		}
	});
});

describe("CheckLocalPublication debt register verification", () => {
	it("passes when every cited debt entry is committed in its register file", () => {
		const publication = deferredPublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(undefined, new Map([["docs/debt.md", "## DEBT-066 — legacy migration\n"]])),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ status: "clean", command: "check-local" });
	});

	it("refuses with DEBT_ENTRY_MISSING when the register file is not committed at HEAD", () => {
		const publication = deferredPublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "DEBT_ENTRY_MISSING",
			message: "the debt register file is not committed at HEAD: docs/debt.md",
		});
	});

	it("refuses with DEBT_ENTRY_MISSING when the identifier is only allocated or mentioned in prose", () => {
		const publication = deferredPublication();
		const register =
			"# Accepted debt register\n\n**ID to use for the next new debt:** `DEBT-066`. This is an allocation counter, not an open debt.\n\n## Open debts\n\nHistorical notes about DEBT-066.\n";
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(undefined, new Map([["docs/debt.md", register]])),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "DEBT_ENTRY_MISSING",
			message: "the debt register does not contain DEBT-066: docs/debt.md",
		});
	});

	it("refuses with DEBT_ENTRY_MISSING when the register lacks the cited identifier", () => {
		const publication = deferredPublication();
		const operation = new CheckLocalPublication(
			() => publication,
			renderPublication,
			() => makeSyntheticPolicy(),
			makeInventoryCollector(undefined, new Map([["docs/debt.md", "## DEBT-0661 — unrelated entry\n"]])),
			() => renderPublication(publication),
		);

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "DEBT_ENTRY_MISSING",
			message: "the debt register does not contain DEBT-066: docs/debt.md",
		});
	});
});
