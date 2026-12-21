import { describe, expect, it } from "vitest";

import {
	branchNameViolation,
	conventionalTitleViolation,
	hasBreakingMark,
	MAX_BRANCH_NAME_LENGTH,
	MAX_TITLE_LENGTH,
} from "#scripts/pr_content/domain/naming.ts";

const VALID_BRANCHES = [
	"feat/git-pr/harden-naming-standard",
	"build/deps/upgrade-node-runtime",
	"fix/core-sync/deliver-shared-rules",
	"refactor/core/replace-shared-ownership",
] as const;

const INVALID_BRANCHES: ReadonlyArray<readonly [string, string]> = [
	["inf/standardize-branch-names", "must match type/scope/description"],
	["fix/mcp-portable-launch", "must match type/scope/description"],
	["feat/git-pr/validate-branch.patch", "must match type/scope/description"],
	["feat/Git-Pr/validate-branch", "must match type/scope/description"],
	["Feat/git-pr/validate-branch", "must match type/scope/description"],
	["hotfix/git-pr/validate-branch", "must match type/scope/description"],
	["chore/repo/deliver-pending-worktree-2026-12-11", "must not use a deliver-pending-* catch-all name"],
	["feat/git-pr/add-date-2026-12-11", "must not contain a calendar date"],
	["feat/git-pr/add-date-20261211", "must not contain a calendar date"],
];

const VALID_TITLES = [
	"feat(git-pr): validate branch and commit naming",
	"fix(git-pr)!: reject malformed branch names",
	"docs(git-pr): update the CLI contract references",
] as const;

const INVALID_TITLES: ReadonlyArray<readonly [string, string]> = [
	["", "must match type(scope): summary"],
	["feat: missing scope", "must match type(scope): summary"],
	["hotfix(git-pr): use a supported type", "must match type(scope): summary"],
	["fix(git-pr): Trailing period.", "must match type(scope): summary"],
	["fix(git-pr): Uppercase start", "must match type(scope): summary"],
	["fix(git-pr):missing space after colon", "must match type(scope): summary"],
	["fix(git-pr): trailing whitespace ", "must not start or end with whitespace"],
	["feat(git-pr): this commit subject deliberately exceeds the seventy-two character limit", "exceeds 72 characters"],
];

describe("branch name rules", () => {
	it("accepts branch names in type/scope/description form up to 60 characters", () => {
		for (const branch of VALID_BRANCHES) expect(branchNameViolation(branch)).toBeUndefined();

		const descriptionAtLimit = "a".repeat(MAX_BRANCH_NAME_LENGTH - "feat/git-pr/".length);
		expect(branchNameViolation(`feat/git-pr/${descriptionAtLimit}`)).toBeUndefined();
	});

	it("rejects branch names outside the standard with a specific reason", () => {
		for (const [branch, expected] of INVALID_BRANCHES) {
			expect(branchNameViolation(branch)).toContain(expected);
		}

		const descriptionOverLimit = "a".repeat(MAX_BRANCH_NAME_LENGTH - "feat/git-pr/".length + 1);
		expect(branchNameViolation(`feat/git-pr/${descriptionOverLimit}`)).toBe("exceeds 60 characters");
	});
});

describe("conventional title rules", () => {
	it("accepts conforming titles and detects the optional breaking mark", () => {
		for (const title of VALID_TITLES) expect(conventionalTitleViolation(title)).toBeUndefined();

		expect(hasBreakingMark("fix(git-pr)!: reject malformed branch names")).toBe(true);
		expect(hasBreakingMark("fix(git-pr): reject malformed branch names")).toBe(false);
	});

	it("rejects titles outside the standard with a specific reason", () => {
		for (const [title, expected] of INVALID_TITLES) {
			expect(conventionalTitleViolation(title)).toContain(expected);
		}

		const summaryAtLimit = "a".repeat(MAX_TITLE_LENGTH - "feat(git-pr): ".length);
		expect(conventionalTitleViolation(`feat(git-pr): ${summaryAtLimit}`)).toBeUndefined();
		expect(conventionalTitleViolation(`feat(git-pr): ${summaryAtLimit}b`)).toBe("exceeds 72 characters");
	});
});
