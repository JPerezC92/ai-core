import { describe, expect, it } from "vitest";
import { mock } from "vitest-mock-extended";

import type { AttributionPolicy } from "#scripts/attribution_scan/domain/records.ts";
import type { PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import type { Publication } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import { CheckLocalPublication } from "#scripts/pr_verification/application/check_local_publication.ts";
import type { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import type {
	AttributionPolicyReader,
	CommittedFileReader,
	TextReader,
} from "#scripts/pr_verification/domain/ports.ts";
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
	makeAttributionPolicy,
	makeCaseFoldedAttributionLine,
	makeCaseFoldedIdentityPolicy,
	makeChangedFile,
	makeLocalInventory,
	makeMultilineMatchingContents,
	makeOrdinaryIdentityMention,
	makeSyntheticPolicy,
} from "#tests/support/verification-fixtures.ts";

function makeInventoryCollector(result?: LocalInventory | VerificationError) {
	const collector = mock<Pick<CollectLocalInventory, "execute">>();
	collector.execute.mockImplementation((prNumber, base) => result ?? makeLocalInventory({ prNumber, base }));
	return collector;
}

/** Wire the operation over mocked ports, with the real renderer. */
function makeOperation(options: {
	publication: Publication;
	policy?: AttributionPolicy;
	collector?: ReturnType<typeof makeInventoryCollector>;
	registers?: ReadonlyMap<string, string>;
	readBody?: () => string;
}): CheckLocalPublication {
	const committedFiles = mock<CommittedFileReader>();
	committedFiles.readFileIfPresent.mockImplementation((_commit, path) => options.registers?.get(path) ?? null);
	return new CheckLocalPublication(
		mock<PublicationReader>({ read: () => options.publication }),
		mock<PublicationRenderer>({ render: renderPublication }),
		mock<AttributionPolicyReader>({ readPolicy: () => options.policy ?? makeSyntheticPolicy() }),
		options.collector ?? makeInventoryCollector(),
		committedFiles,
		mock<TextReader>({ readText: options.readBody ?? (() => renderPublication(options.publication)) }),
	);
}

/** Run the check for a clean publication over one local inventory. */
function checkInventory(inventory: LocalInventory, policy?: AttributionPolicy) {
	const operation = makeOperation({
		publication: makeSingleStagePublication(),
		collector: makeInventoryCollector(inventory),
		...(policy === undefined ? {} : { policy }),
	});
	return operation.execute({ inputPath: "pr-publication.json", base: "origin/main", policyPath: "policy.json" });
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
		const operation = makeOperation({ publication, readBody: () => renderedBody });

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
			bodyPath: "pr-body.md",
		});

		expect(result).toEqual({
			prNumber: null,
			headSha: FIXTURE_HEAD_SHA,
			base: "origin/main",
			matches: [],
			exclusions: [],
		});
	});

	it("passes a publication with prNumber and skips on-disk body check when bodyPath is omitted", () => {
		const publication = makeReviewPublication();
		const operation = makeOperation({
			publication,
			readBody: () => {
				throw new Error("should not read body file when bodyPath is omitted");
			},
		});

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ prNumber: 12, matches: [] });
	});

	it("rejects a stale on-disk body file that differs from the publication input", () => {
		const publication = makeSingleStagePublication();
		const operation = makeOperation({ publication, readBody: () => "## Summary\n\n- stale body\n" });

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
		const operation = makeOperation({
			publication,
			collector: makeInventoryCollector(makeLocalInventory({ headSha: "d".repeat(40) })),
		});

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
		const operation = makeOperation({
			publication,
			policy,
			collector: makeInventoryCollector(
				makeLocalInventory({ commitMessage: `feat(review): test\n\n${attribution}` }),
			),
		});

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({
			code: "ATTRIBUTION_DETECTED",
			details: {
				prNumber: null,
				headSha: FIXTURE_HEAD_SHA,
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
		const operation = makeOperation({ publication, collector: makeInventoryCollector(failure) });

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
		const operation = makeOperation({
			publication,
			collector: makeInventoryCollector(
				makeLocalInventory({
					branch: "feat/git-pr/harden-naming-standard",
					nonMergeSubjects: [
						"feat(git-pr): validate branch and commit naming",
						"docs(git-pr): document the naming standard",
					],
				}),
			),
		});

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ matches: [] });
	});

	const descriptionAtLimit = "a".repeat(60 - "feat/git-pr/".length);

	it.each([
		"feat/git-pr/harden-naming-standard",
		"build/deps/upgrade-node-runtime",
		"fix/core-sync/deliver-shared-rules",
		"refactor/core/replace-shared-ownership",
		`feat/git-pr/${descriptionAtLimit}`,
	])("accepts the branch %s", (branch) => {
		expect(checkInventory(makeLocalInventory({ branch }))).toMatchObject({ matches: [] });
	});

	it.each([
		["inf/standardize-branch-names", "must match type/scope/description"],
		["fix/mcp-portable-launch", "must match type/scope/description"],
		["feat/git-pr/validate-branch.patch", "must match type/scope/description"],
		["feat/Git-Pr/validate-branch", "must match type/scope/description"],
		["Feat/git-pr/validate-branch", "must match type/scope/description"],
		["hotfix/git-pr/validate-branch", "must match type/scope/description"],
		["chore/repo/deliver-pending-worktree-2026-12-11", "must not use a deliver-pending-* catch-all name"],
		["feat/git-pr/add-date-2026-12-11", "must not contain a calendar date"],
		["feat/git-pr/add-date-20261211", "must not contain a calendar date"],
		[`feat/git-pr/${descriptionAtLimit}a`, "exceeds 60 characters"],
	])("refuses the branch %s", (branch, reason) => {
		expect(checkInventory(makeLocalInventory({ branch }))).toMatchObject({
			code: "BRANCH_NAME_INVALID",
			message: expect.stringContaining(reason),
		});
	});

	it("refuses a detached HEAD with BRANCH_NAME_INVALID", () => {
		const publication = makeSingleStagePublication();
		const operation = makeOperation({
			publication,
			collector: makeInventoryCollector(makeLocalInventory({ branch: null })),
		});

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

	const summaryAtLimit = "a".repeat(72 - "feat(git-pr): ".length);

	it.each([
		"feat(git-pr): validate branch and commit naming",
		"fix(git-pr)!: reject malformed branch names",
		"docs(git-pr): update the CLI contract references",
		`feat(git-pr): ${summaryAtLimit}`,
	])("accepts the commit subject %s", (subject) => {
		expect(checkInventory(makeLocalInventory({ nonMergeSubjects: [subject] }))).toMatchObject({ matches: [] });
	});

	it.each([
		["", "must match type(scope): summary"],
		["feat: missing scope", "must match type(scope): summary"],
		["hotfix(git-pr): use a supported type", "must match type(scope): summary"],
		["fix(git-pr): trailing period.", "must match type(scope): summary"],
		["fix(git-pr): Uppercase start", "must match type(scope): summary"],
		["fix(git-pr):missing space after colon", "must match type(scope): summary"],
		["fix(git-pr): trailing whitespace ", "must not start or end with whitespace"],
		[
			"feat(git-pr): this commit subject deliberately exceeds the seventy-two character limit",
			"exceeds 72 characters",
		],
		[`feat(git-pr): ${summaryAtLimit}b`, "exceeds 72 characters"],
	])("refuses the commit subject %j", (subject, reason) => {
		const result = checkInventory(
			makeLocalInventory({ nonMergeSubjects: ["feat(git-pr): validate branch and commit naming", subject] }),
		);

		expect(result).toMatchObject({ code: "COMMIT_SUBJECT_INVALID", message: expect.stringContaining(reason) });
	});
});

describe("CheckLocalPublication debt register verification", () => {
	it("passes when every cited debt entry is committed in its register file", () => {
		const publication = deferredPublication();
		const operation = makeOperation({
			publication,
			registers: new Map([["docs/debt.md", "## DEBT-066 — legacy migration\n"]]),
		});

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ matches: [] });
	});

	it.each([
		"## DEBT-066 — heading entry",
		"- **DEBT-066** — list entry",
		"| DEBT-066 | table entry |",
		"ID: DEBT-066",
		"**DEBT-066** — bare entry",
	])("reads %j as an entry declaration", (entry) => {
		const operation = makeOperation({
			publication: deferredPublication(),
			registers: new Map([["docs/debt.md", `# Accepted debt register\n\n${entry}\n`]]),
		});

		const result = operation.execute({
			inputPath: "pr-publication.json",
			base: "origin/main",
			policyPath: "policy.json",
		});

		expect(result).toMatchObject({ matches: [] });
	});

	it("refuses with DEBT_ENTRY_MISSING when the register file is not committed at HEAD", () => {
		const publication = deferredPublication();
		const operation = makeOperation({ publication });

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
		const operation = makeOperation({ publication, registers: new Map([["docs/debt.md", register]]) });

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
		const operation = makeOperation({
			publication,
			registers: new Map([["docs/debt.md", "## DEBT-0661 — unrelated entry\n"]]),
		});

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

describe("CheckLocalPublication attribution matching", () => {
	const overlaps: Readonly<Record<string, readonly string[]>> = { "GitHub Copilot": ["GitHub Copilot", "Copilot"] };
	const subject = "feat(review): test";

	it("matches every policy marker and identity pair carried on the same line", () => {
		const policy = makeAttributionPolicy();

		for (const [markerIndex, marker] of policy.markers.entries()) {
			for (const [identityIndex, identity] of policy.identities.entries()) {
				const line = makeAttributionLine(policy, markerIndex, identityIndex);

				const result = checkInventory(makeLocalInventory({ commitMessage: `${subject}\n\n${line}` }), policy);

				expect(result).toMatchObject({
					code: "ATTRIBUTION_DETECTED",
					details: {
						matches: (overlaps[identity] ?? [identity]).map((reportedIdentity) => ({
							surface: "commit-message",
							source: FIXTURE_HEAD_SHA,
							path: null,
							line: 3,
							marker,
							identity: reportedIdentity,
						})),
					},
				});
			}
		}
	});

	it("does not match an ordinary identity mention without a marker", () => {
		const policy = makeAttributionPolicy();
		const commitMessage = `${subject}\n\n${makeOrdinaryIdentityMention(policy)}`;

		expect(checkInventory(makeLocalInventory({ commitMessage }), policy)).toMatchObject({ matches: [] });
	});

	it("matches case-insensitively and reports surface, source, path and line without source text", () => {
		const policy = makeAttributionPolicy();
		const { artifactContent, fileContent } = makeMultilineMatchingContents(policy);

		const result = checkInventory(
			makeLocalInventory({
				commitMessage: artifactContent,
				nonMergeSubjects: [subject],
				filePath: "src/example.py",
				fileContent,
			}),
			policy,
		);

		expect(result).toHaveProperty("details.matches", [
			{
				surface: "commit-message",
				source: FIXTURE_HEAD_SHA,
				path: null,
				line: 3,
				marker: "Co-authored-by:",
				identity: "OpenAI",
			},
			{
				surface: "changed-file",
				source: null,
				path: "src/example.py",
				line: 2,
				marker: "Co-authored-by:",
				identity: "OpenAI",
			},
		]);
	});

	it("does not fold case beyond Unicode lowercasing", () => {
		const policy = makeCaseFoldedIdentityPolicy();
		const commitMessage = `${subject}\n\n${makeCaseFoldedAttributionLine(policy)}`;

		expect(checkInventory(makeLocalInventory({ commitMessage }), policy)).toMatchObject({ matches: [] });
	});

	it("excludes only the exact policy self_excluded_file path without matching a dot-prefixed copy", () => {
		const policy = makeAttributionPolicy();
		const matchingLine = makeAttributionLine(policy);

		const result = checkInventory(
			makeLocalInventory({
				changedFiles: [
					makeChangedFile(policy.selfExcludedFile, matchingLine),
					makeChangedFile(`./${policy.selfExcludedFile}`, matchingLine),
				],
			}),
			policy,
		);

		expect(result).toMatchObject({
			code: "ATTRIBUTION_DETECTED",
			details: {
				exclusions: [{ path: policy.selfExcludedFile, reason: "policy self-exclusion" }],
				matches: [{ path: `./${policy.selfExcludedFile}` }],
			},
		});
	});

	it("normalizes the slash direction of the excluded path", () => {
		const policy = makeAttributionPolicy();
		const windowsPath = policy.selfExcludedFile.replace(/\//gu, "\\");

		const result = checkInventory(
			makeLocalInventory({ changedFiles: [makeChangedFile(windowsPath, makeAttributionLine(policy))] }),
			policy,
		);

		expect(result).toMatchObject({
			matches: [],
			exclusions: [{ path: windowsPath, reason: "policy self-exclusion" }],
		});
	});

	it.each([
		["an unknown schema", { schema: 2 }, "policy schema must be 1"],
		["a blank excluded path", { selfExcludedFile: "   " }, "policy self_excluded_file must be a non-empty string"],
		["no markers", { markers: [] }, "policy markers must be a non-empty string list"],
		["no identities", { identities: [] }, "policy identities must be a non-empty string list"],
	])("refuses a policy with %s", (_description, override, message) => {
		const result = checkInventory(makeLocalInventory(), { ...makeAttributionPolicy(), ...override });

		expect(result).toMatchObject({ code: "POLICY_INVALID", message });
	});
});
