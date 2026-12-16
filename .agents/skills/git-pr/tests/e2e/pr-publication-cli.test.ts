/** End-to-end tests for the unified `pr_publication.ts` CLI (render, check-local, verify). */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { makeReviewDocument, makeSingleStageDocument, TITLE } from "#tests/support/publication-fixtures.ts";
import {
	commitFixtureTree,
	createBinaryOnlyRepository,
	createCommittedRepository,
	createFixtureEnvironment,
	createMalformedTextRepository,
	loadApprovedPolicy,
	makeAttributionLine,
	runFixtureGit,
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

describe("unified pr_publication CLI", () => {
	it("completes the full single-stage render, check-local and verify lifecycle with one JSON and one body file", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		const delivery = join(root, "delivery");
		mkdirSync(delivery, { recursive: true });
		const inputPath = join(delivery, "pr-publication.json");
		const bodyPath = join(delivery, "pr-body.md");
		const singleStageDoc = makeSingleStageDocument({ headSha: repo.head, baseRef: "main" });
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
		expect(bodyText).not.toContain("- PR: `#");
		expect(bodyText).toContain(`- Immutable head SHA: \`${repo.head}\``);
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
		// Zero snapshot or receipt files written to delivery directory.
		expect(readdirSync(delivery).sort()).toEqual(["pr-body.md", "pr-publication.json"]);

		const persistedCapture = JSON.stringify({
			number: 266,
			headRefOid: repo.head,
			baseRefName: "main",
			headRefName: "refactor/git-pr/simplify-pr-publication",
			state: "OPEN",
			title: TITLE,
			body: bodyText,
		});
		const verifiedStdin = runCli(["verify", "--input", inputPath, "--persisted", "-", "--pr", "266"], {
			input: persistedCapture,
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

		// Rework update: edit the same JSON in place with prNumber + verdict and atomically overwrite pr-body.md.
		const updatedDoc = makeReviewDocument({ prNumber: 266, headSha: repo.head, baseRef: "main" });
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
		expect(updatedBody).toContain("- PR: `#266`");
		expect(readdirSync(delivery).sort()).toEqual(["pr-body.md", "pr-publication.json"]);

		const capturePath = join(root, "persisted.json");
		writeFileSync(
			capturePath,
			JSON.stringify({
				number: 266,
				headRefOid: repo.head,
				baseRefName: "main",
				headRefName: "refactor/git-pr/simplify-pr-publication",
				state: "OPEN",
				title: TITLE,
				body: updatedBody,
			}),
			"utf8",
		);
		const verifiedFile = runCli(["verify", "--input", inputPath, "--persisted", capturePath]);
		expect(verifiedFile.status, verifiedFile.stderr).toBe(0);
		expect(JSON.parse(verifiedFile.stdout)).toMatchObject({ status: "verified", prNumber: 266, matches: [] });
	});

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

	it("blocks publication when check-local detects an attribution line in a committed file", () => {
		const root = makeDirectory();
		const repo = createCommittedRepository(join(root, "repo"));
		const policy = loadApprovedPolicy();
		writeFileSync(join(repo.directory, "src", "current.py"), `${makeAttributionLine(policy)}\n`, "utf8");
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

	it("refuses diverged persisted title, diverged persisted body, and invalid UTF-16LE captures", () => {
		const root = makeDirectory();
		const inputPath = join(root, "pr-publication.json");
		const bodyPath = join(root, "pr-body.md");
		const doc = makeSingleStageDocument();
		writeFileSync(inputPath, JSON.stringify(doc), "utf8");
		expect(runCli(["render", "--input", inputPath, "--output", bodyPath]).status).toBe(0);
		const bodyText = readFileSync(bodyPath, "utf8");

		const wrongTitle = runCli(["verify", "--input", inputPath, "--persisted", "-"], {
			input: JSON.stringify({
				number: 10,
				headRefOid: doc.review.headSha,
				baseRefName: "main",
				headRefName: "feat/x/y",
				state: "OPEN",
				title: "fix(review): wrong remote title",
				body: bodyText,
			}),
		});
		expect(wrongTitle.status).toBe(1);
		expect(JSON.parse(wrongTitle.stdout)).toMatchObject({
			code: "READBACK_DIVERGED",
			message: "persisted title differs from the publication input",
		});

		const wrongBody = runCli(["verify", "--input", inputPath, "--persisted", "-"], {
			input: JSON.stringify({
				number: 10,
				headRefOid: doc.review.headSha,
				baseRefName: "main",
				headRefName: "feat/x/y",
				state: "OPEN",
				title: doc.title,
				body: "drifted remotely\n",
			}),
		});
		expect(wrongBody.status).toBe(1);
		expect(JSON.parse(wrongBody.stdout)).toMatchObject({
			code: "READBACK_DIVERGED",
			message: "persisted body differs from the intended publication",
		});

		const utf16Path = join(root, "utf16.json");
		writeFileSync(utf16Path, Buffer.from([0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]));
		const badEncoding = runCli(["verify", "--input", inputPath, "--persisted", utf16Path]);
		expect(badEncoding.status).toBe(2);
		expect(badEncoding.stderr).toContain("input/output failure:");
	});

	it("leaves an existing body unchanged when render rejects an invalid publication JSON", () => {
		const root = makeDirectory();
		const inputPath = join(root, "pr-publication.json");
		const bodyPath = join(root, "pr-body.md");
		writeFileSync(inputPath, "not json", "utf8");
		writeFileSync(bodyPath, "previous body\n", "utf8");

		const result = runCli(["render", "--input", inputPath, "--output", bodyPath]);

		expect(result.status).toBe(1);
		expect(JSON.parse(result.stdout)).toEqual({
			code: "INPUT_INVALID",
			message: "valid JSON publication required",
		});
		expect(readFileSync(bodyPath, "utf8")).toBe("previous body\n");
		expect(existsSync(`${bodyPath}.receipt.json`)).toBe(false);
	});

	it("supports --help and rejects retired commands and invalid arguments with exit 2", () => {
		const help = runCli(["--help"]);
		expect(help.status).toBe(0);
		expect(help.stdout).toContain("pr_publication.ts <render|check-local|verify>");

		const invalidInvocations = [
			[],
			["snapshot", "--input", "a.json", "--paths", "p.json", "--output", "o.json"],
			["prepare-snapshot", "--receipt", "r.json"],
			["prepare-local", "--pr", "1", "--base", "main"],
			["render", "--input", "a.json"],
			["render", "--input", "a.json", "--output", "b.md", "--decisions", "d.json"],
			["verify", "--input", "a.json", "--persisted", "-", "--pr", "0"],
			["verify", "--input", "a.json", "--persisted", "-", "--baseline", "b.json"],
		];

		for (const args of invalidInvocations) {
			const run = runCli(args);
			expect(run.status, args.join(" ")).toBe(2);
			expect(run.stdout, args.join(" ")).toBe("");
			expect(run.stderr, args.join(" ")).toContain("error:");
		}
	});
});
