/**
 * End-to-end tests for the assembled `pr_publication.ts` CLI (render, check-local, verify).
 *
 * R11 justification: spawning real Node subprocesses against isolated Git repositories is
 * required here to prove full CLI entry-point wiring, default bundled policy resolution,
 * atomic file writes with zero sidecar files, stdin/file capture decoding, real Git
 * binary/malformed-UTF-8 boundaries, and process exit-code/stream contracts across commands.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import {
	makeAdvisoryFinding,
	makeDecision,
	makeReviewDocument,
	makeReviewPublication,
	makeSingleStageDocument,
	makeSingleStagePublication,
	TITLE,
} from "#tests/support/publication-fixtures.ts";
import {
	commitFixtureTree,
	createBinaryOnlyRepository,
	createCommittedRepository,
	createFixtureEnvironment,
	createMalformedTextRepository,
	runFixtureGit,
} from "#tests/support/git-repository-fixtures.ts";
import {
	makeAttributionLine,
	makeAttributionPolicy,
	makePersistedCapture,
	makeSingleStageCapture,
} from "#tests/support/verification-fixtures.ts";

const entryPoint = resolve(dirname(fileURLToPath(import.meta.url)), "../../scripts/pr_publication.ts");
const temporaryDirectories: string[] = [];

function makeDirectory(): string {
	const directory = mkdtempSync(join(tmpdir(), "git-pr-cli-e2e-"));
	temporaryDirectories.push(directory);
	return directory;
}

function runCli(args: readonly string[], options: { cwd?: string; env?: NodeJS.ProcessEnv; input?: string } = {}) {
	const completed = spawnSync(process.execPath, [entryPoint, ...args], {
		cwd: options.cwd,
		env: options.env ?? process.env,
		encoding: "utf8",
		input: options.input,
	});
	if (completed.error) throw completed.error;
	return {
		status: completed.status ?? -1,
		stdout: completed.stdout,
		stderr: completed.stderr,
	};
}

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

describe("single-stage render, check-local and verify lifecycle", () => {
	it("completes single-stage publication via stdin and rework update via file with zero sidecars", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		const delivery = join(root, "delivery");
		mkdirSync(delivery, { recursive: true });
		const inputPath = join(delivery, "pr-publication.json");
		const bodyPath = join(delivery, "pr-body.md");
		const singleStageDoc = makeSingleStageDocument({ headSha: repo.head, baseRef: "main" });
		const singleStagePublication = makeSingleStagePublication({ headSha: repo.head, baseRef: "main" });
		writeFileSync(inputPath, JSON.stringify(singleStageDoc, null, 2), "utf8");

		const rendered = runCli(["render", "--input", inputPath, "--output", bodyPath]);
		expect(rendered.status, rendered.stderr).toBe(0);
		expect(JSON.parse(rendered.stdout)).toEqual({
			command: "render",
			headSha: repo.head,
			status: "prepared",
			title: TITLE,
		});
		const bodyText = readFileSync(bodyPath, "utf8");
		expect(bodyText).toContain("## Why");
		expect(bodyText).toContain("<summary>How it was checked (1 check passed)</summary>");
		expect(bodyText).not.toContain("- PR: `#");
		expect(bodyText).not.toContain("Immutable head SHA");
		expect(bodyText).not.toContain("Scope command");
		expect(bodyText).not.toContain(repo.head);
		expect(readdirSync(delivery).sort()).toEqual(["pr-body.md", "pr-publication.json"]);

		const checked = runCli(["check-local", "--input", inputPath, "--base", repo.base, "--body", bodyPath], {
			cwd: repo.directory,
			env: createFixtureEnvironment(),
		});
		expect(checked.status, checked.stderr).toBe(0);
		expect(JSON.parse(checked.stdout)).toEqual({
			base: repo.base,
			command: "check-local",
			exclusions: [],
			head_sha: repo.head,
			matches: [],
			pr_number: null,
			status: "clean",
		});
		expect(readdirSync(delivery).sort()).toEqual(["pr-body.md", "pr-publication.json"]);

		const persistedCapture = makeSingleStageCapture(singleStagePublication, 266, {
			headRefName: "refactor/git-pr/simplify-pr-publication",
			body: bodyText,
		});
		const verifiedStdin = runCli(["verify", "--input", inputPath, "--persisted", "-", "--pr", "266"], {
			input: JSON.stringify(persistedCapture),
		});
		expect(verifiedStdin.status, verifiedStdin.stderr).toBe(0);
		expect(JSON.parse(verifiedStdin.stdout)).toEqual({
			baseRefName: "main",
			command: "verify",
			headSha: repo.head,
			matches: [],
			prNumber: 266,
			status: "verified",
			title: TITLE,
		});

		const updatedDoc = makeReviewDocument({ prNumber: 266, headSha: repo.head, baseRef: "main" });
		const updatedPublication = makeReviewPublication({ prNumber: 266, headSha: repo.head, baseRef: "main" });
		writeFileSync(inputPath, JSON.stringify(updatedDoc, null, 2), "utf8");
		const reRendered = runCli(["render", "--input", inputPath, "--output", bodyPath]);
		expect(reRendered.status, reRendered.stderr).toBe(0);
		expect(JSON.parse(reRendered.stdout)).toMatchObject({
			command: "render",
			headSha: repo.head,
			prNumber: 266,
			status: "prepared",
			title: TITLE,
		});
		const updatedBody = readFileSync(bodyPath, "utf8");
		expect(updatedBody).toContain("[PASS] — Zero open findings; every required check is verified.\n");
		expect(updatedBody).not.toContain("#266");
		expect(updatedBody).not.toContain(repo.head);
		expect(readdirSync(delivery).sort()).toEqual(["pr-body.md", "pr-publication.json"]);

		const capturePath = join(root, "persisted.json");
		writeFileSync(
			capturePath,
			JSON.stringify(
				makePersistedCapture(updatedPublication, {
					headRefName: "refactor/git-pr/simplify-pr-publication",
					body: updatedBody,
				}),
			),
			"utf8",
		);
		const verifiedFile = runCli(["verify", "--input", inputPath, "--persisted", capturePath]);
		expect(verifiedFile.status, verifiedFile.stderr).toBe(0);
		expect(JSON.parse(verifiedFile.stdout)).toMatchObject({ status: "verified", prNumber: 266, matches: [] });
	});
});

describe("pre-publication local Git and attribution checks", () => {
	it("handles binary-only repositories cleanly and fails closed on malformed UTF-8 text files", () => {
		const root = makeDirectory();
		const binaryRepo = createBinaryOnlyRepository(join(root, "binary-repo"));
		const binaryInput = join(root, "binary-publication.json");
		writeFileSync(
			binaryInput,
			JSON.stringify(makeSingleStageDocument({ headSha: binaryRepo.head, baseRef: "main" })),
			"utf8",
		);
		const binaryCheck = runCli(["check-local", "--input", binaryInput, "--base", binaryRepo.base], {
			cwd: binaryRepo.directory,
			env: createFixtureEnvironment(),
		});
		expect(binaryCheck.status, binaryCheck.stderr).toBe(0);
		expect(JSON.parse(binaryCheck.stdout)).toMatchObject({ status: "clean", matches: [] });

		const malformedRepo = createMalformedTextRepository(join(root, "malformed-repo"));
		const malformedInput = join(root, "malformed-publication.json");
		writeFileSync(
			malformedInput,
			JSON.stringify(makeSingleStageDocument({ headSha: malformedRepo.head, baseRef: "main" })),
			"utf8",
		);
		const malformedCheck = runCli(["check-local", "--input", malformedInput, "--base", malformedRepo.base], {
			cwd: malformedRepo.directory,
			env: createFixtureEnvironment(),
		});
		expect(malformedCheck.status).toBe(2);
		expect(malformedCheck.stdout).toBe("");
		expect(malformedCheck.stderr).toBe("git read failure: git output was not valid UTF-8\n");
	});

	it("blocks publication with exit 1 when check-local detects attribution using the bundled default policy", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		writeFileSync(
			join(repo.directory, "src", "current.py"),
			`${makeAttributionLine(makeAttributionPolicy())}\n`,
			"utf8",
		);
		runFixtureGit(repo.directory, "add", "src/current.py");
		const headWithAttribution = commitFixtureTree(repo.directory, "fix(review): add file");

		const inputPath = join(root, "pr-publication.json");
		writeFileSync(
			inputPath,
			JSON.stringify(makeSingleStageDocument({ headSha: headWithAttribution, baseRef: "main" })),
			"utf8",
		);

		const check = runCli(["check-local", "--input", inputPath, "--base", repo.base], {
			cwd: repo.directory,
			env: createFixtureEnvironment(),
		});
		expect(check.status).toBe(1);
		expect(JSON.parse(check.stdout)).toMatchObject({
			code: "ATTRIBUTION_DETECTED",
			matches: [{ surface: "changed-file", path: "src/current.py", line: 1 }],
		});
	});

	it("verifies cited debt entries against the committed register file at HEAD", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		const deferral = makeDecision({
			actor: "user",
			statement: "Migrate legacy inventories.",
			destination: "docs/debt.md (DEBT-066)",
		});
		const basePublication = makeSingleStagePublication({ headSha: repo.head, baseRef: "main" });
		const withDebt = {
			...basePublication,
			review: {
				...basePublication.review!,
				findings: [makeAdvisoryFinding({ status: "DEFERRED", deferral, acceptance: deferral })],
			},
		};
		const inputPath = join(root, "pr-publication.json");
		writeFileSync(inputPath, JSON.stringify(withDebt), "utf8");
		const env = createFixtureEnvironment();

		const missingFile = runCli(["check-local", "--input", inputPath, "--base", repo.base], {
			cwd: repo.directory,
			env,
		});
		expect(missingFile.status).toBe(1);
		expect(JSON.parse(missingFile.stdout)).toMatchObject({ code: "DEBT_ENTRY_MISSING" });

		mkdirSync(join(repo.directory, "docs"), { recursive: true });
		writeFileSync(join(repo.directory, "docs", "debt.md"), "# Accepted debt register\n\nNone recorded.\n", "utf8");
		runFixtureGit(repo.directory, "add", "docs/debt.md");
		const headWithoutEntry = commitFixtureTree(repo.directory, "docs(debt): add register");
		writeFileSync(
			inputPath,
			JSON.stringify({
				...withDebt,
				review: { ...withDebt.review, headSha: headWithoutEntry },
			}),
			"utf8",
		);
		const absentEntry = runCli(["check-local", "--input", inputPath, "--base", repo.base], {
			cwd: repo.directory,
			env,
		});
		expect(absentEntry.status).toBe(1);
		expect(JSON.parse(absentEntry.stdout)).toMatchObject({
			code: "DEBT_ENTRY_MISSING",
			message: "the debt register does not contain DEBT-066: docs/debt.md",
		});

		writeFileSync(
			join(repo.directory, "docs", "debt.md"),
			"# Accepted debt register\n\n## DEBT-066 — Migrate legacy inventories\n\nOpen.\n",
			"utf8",
		);
		const uncommittedEdit = runCli(["check-local", "--input", inputPath, "--base", repo.base], {
			cwd: repo.directory,
			env,
		});
		expect(uncommittedEdit.status).toBe(1);
		expect(JSON.parse(uncommittedEdit.stdout)).toMatchObject({
			code: "DEBT_ENTRY_MISSING",
			message: "the debt register does not contain DEBT-066: docs/debt.md",
		});
		runFixtureGit(repo.directory, "add", "docs/debt.md");
		const headWithEntry = commitFixtureTree(repo.directory, "docs(debt): record legacy migration");
		writeFileSync(
			inputPath,
			JSON.stringify({
				...withDebt,
				review: { ...withDebt.review, headSha: headWithEntry },
			}),
			"utf8",
		);
		const presentEntry = runCli(["check-local", "--input", inputPath, "--base", repo.base], {
			cwd: repo.directory,
			env,
		});
		expect(presentEntry.status, presentEntry.stderr).toBe(0);
		expect(JSON.parse(presentEntry.stdout)).toMatchObject({ status: "clean", matches: [] });
	});
});

describe("branch and commit subject naming checks", () => {
	it("blocks invalid branches and commit subjects and accepts conforming commits with a merge commit", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		const inputPath = join(root, "pr-publication.json");
		const env = createFixtureEnvironment();
		const writeInput = (headSha: string) => {
			writeFileSync(inputPath, JSON.stringify(makeSingleStageDocument({ headSha, baseRef: "main" })), "utf8");
		};
		const checkLocal = () =>
			runCli(["check-local", "--input", inputPath, "--base", repo.base], {
				cwd: repo.directory,
				env,
			});
		writeInput(repo.head);

		for (const branch of [
			"inf/standardize-branch-names",
			"fix/mcp-portable-launch",
			"chore/repo/deliver-pending-worktree-2026-12-11",
			"feat/git-pr/this-branch-name-is-deliberately-longer-than-sixty-characters",
		]) {
			runFixtureGit(repo.directory, "checkout", "-q", "-B", branch);
			const check = checkLocal();
			expect(check.status, branch).toBe(1);
			expect(JSON.parse(check.stdout), branch).toMatchObject({ code: "BRANCH_NAME_INVALID" });
		}

		runFixtureGit(repo.directory, "checkout", "-q", "--detach");
		const detached = checkLocal();
		expect(detached.status).toBe(1);
		expect(JSON.parse(detached.stdout)).toMatchObject({
			code: "BRANCH_NAME_INVALID",
			message: "a checked-out branch named type/scope/description is required",
		});

		runFixtureGit(repo.directory, "checkout", "-q", repo.branch);
		writeFileSync(join(repo.directory, "src", "naming.py"), "naming = 1\n", "utf8");
		runFixtureGit(repo.directory, "add", "src/naming.py");
		const invalidHead = commitFixtureTree(
			repo.directory,
			"feat(git-pr): this commit subject deliberately exceeds the seventy-two character limit",
		);
		writeInput(invalidHead);
		const invalidSubject = checkLocal();
		expect(invalidSubject.status).toBe(1);
		expect(JSON.parse(invalidSubject.stdout)).toMatchObject({ code: "COMMIT_SUBJECT_INVALID" });

		runFixtureGit(
			repo.directory,
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.invalid",
			"-c",
			"commit.gpgsign=false",
			"commit",
			"--amend",
			"--quiet",
			"--message",
			"feat(git-pr): validate branch and commit naming",
		);
		const validHead = runFixtureGit(repo.directory, "rev-parse", "HEAD").trim();
		writeInput(validHead);
		const clean = checkLocal();
		expect(clean.status, clean.stderr).toBe(0);
		expect(JSON.parse(clean.stdout)).toMatchObject({ status: "clean", matches: [] });

		runFixtureGit(repo.directory, "checkout", "-q", "-b", "feat/git-pr/side-work");
		writeFileSync(join(repo.directory, "src", "side.py"), "side = 1\n", "utf8");
		runFixtureGit(repo.directory, "add", "src/side.py");
		commitFixtureTree(repo.directory, "feat(git-pr): add side work");
		runFixtureGit(repo.directory, "checkout", "-q", repo.branch);
		writeFileSync(join(repo.directory, "src", "main.py"), "main = 1\n", "utf8");
		runFixtureGit(repo.directory, "add", "src/main.py");
		commitFixtureTree(repo.directory, "fix(git-pr): prepare merge");
		runFixtureGit(
			repo.directory,
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.invalid",
			"-c",
			"commit.gpgsign=false",
			"merge",
			"--no-ff",
			"--no-edit",
			"-m",
			"Merge side work",
			"feat/git-pr/side-work",
		);
		const mergeHead = runFixtureGit(repo.directory, "rev-parse", "HEAD").trim();
		writeInput(mergeHead);
		const mergedClean = checkLocal();
		expect(mergedClean.status, mergedClean.stderr).toBe(0);
		expect(JSON.parse(mergedClean.stdout)).toMatchObject({ status: "clean", matches: [] });
	});
});

describe("persisted capture encoding and CLI entry-point exit contracts", () => {
	it("fails closed with exit 2 on stderr when a persisted capture file is UTF-16LE encoded", () => {
		const root = makeDirectory();
		const inputPath = join(root, "pr-publication.json");
		writeFileSync(inputPath, JSON.stringify(makeSingleStageDocument()), "utf8");
		const utf16Path = join(root, "utf16.json");
		writeFileSync(utf16Path, Buffer.from([0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]));

		const badEncoding = runCli(["verify", "--input", inputPath, "--persisted", utf16Path]);

		expect(badEncoding.status).toBe(2);
		expect(badEncoding.stdout).toBe("");
		expect(badEncoding.stderr).toContain("input/output failure:");
	});

	it("prints usage on --help with exit 0 and routes UsageError to stderr with exit 2", () => {
		const help = runCli(["--help"]);
		expect(help.status).toBe(0);
		expect(help.stdout).toContain("pr_publication.ts <render|check-local|verify>");

		const invalid = runCli(["unknown-command"]);
		expect(invalid.status).toBe(2);
		expect(invalid.stdout).toBe("");
		expect(invalid.stderr).toContain("error:");
	});

	it.each([[["-h"]], [["render", "--help"]], [["check-local", "-h"]], [["verify", "--help"]]])(
		"prints usage for %j with exit 0",
		(args) => {
			const help = runCli(args);

			expect(help.status, help.stderr).toBe(0);
			expect(help.stdout).toContain("usage:");
		},
	);

	it.each([
		[[], "required: command"],
		[["unknown", "--input", "a.json"], "invalid choice: 'unknown'"],
		[["render", "--input", "a.json"], "required: --output"],
		[["render", "--input"], "argument --input: expected one argument"],
		[["check-local", "--input", "a.json"], "required: --base"],
		[["verify", "--input", "a.json"], "required: --persisted"],
		[
			["render", "--input", "a.json", "--output", "b.md", "--unknown", "value"],
			"unrecognized arguments: --unknown value",
		],
		[["verify", "--input", "a.json", "--persisted", "-", "--pr", "0"], "positive integer"],
		[["verify", "--input", "a.json", "--persisted", "-", "--pr", "-3"], "positive integer"],
		[["verify", "--input", "a.json", "--persisted", "-", "--pr", "abc"], "positive integer"],
	])("refuses %j on stderr with exit 2", (args, message) => {
		const refused = runCli(args);

		expect(refused.status).toBe(2);
		expect(refused.stdout).toBe("");
		expect(refused.stderr).toContain(message);
	});
});
