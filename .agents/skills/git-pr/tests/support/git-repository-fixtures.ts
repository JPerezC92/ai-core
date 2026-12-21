/** Temporary Git repository fixtures for integration and end-to-end tests. */

import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const GIT_SOURCE_PATH = "src/current.py";
export const GIT_BINARY_PATH = "src/binary.bin";
export const GIT_CHANGED_BINARY_PATH = "assets/evidence.png";
export const GIT_RENAMED_BINARY_PATH = "assets/renamed-evidence.png";
export const GIT_MALFORMED_TEXT_PATH = "src/latin1.txt";
export const GIT_REMOVED_PATH = "src/deleted.py";
export const GIT_METACHARACTER_PATH = "src/evil;touch injected.txt";
export const GIT_SIDE_EFFECT_NAME = "injected.txt";
export const GIT_RENAMED_FROM_PATH = "src/renamed-from.py";
export const GIT_RENAMED_TO_PATH = "src/renamed-to.py";
export const GIT_RENAMED_CONTENT = "renamed = 1\n";
export const GIT_BASE_CONTENT = "value = 1\n";
export const GIT_CHANGED_CONTENT = "value = 2\n";
export const GIT_REMOVED_CONTENT = "gone = 1\n";
export const GIT_METACHARACTER_CONTENT = "value = 3\n";
export const GIT_BRANCH_NAME = "feat/git-pr/prepare-fixture";
export const GIT_BASE_MESSAGE = "feat: add source files";
export const GIT_CHANGED_MESSAGE = "feat(review): change source files";
export const GIT_ORPHAN_MESSAGE = "feat: an unrelated history";
export const GIT_BINARY_CONTENT = Buffer.from([0xff, 0xfe, 0x00, 0x6e, 0x6f, 0x74, 0x20, 0x74, 0x65, 0x78, 0x74, 0x0a]);
export const GIT_CHANGED_BINARY_CONTENT = Buffer.from([
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
// No NUL byte, so Git still classifies this invalid UTF-8 body as text.
export const GIT_MALFORMED_TEXT_CONTENT = Buffer.from([0x66, 0x6f, 0x6f, 0x20, 0x80, 0x0a]);
export const GIT_REDIRECTING_VARIABLES = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"];

export type GitRepositoryFixture = {
	readonly directory: string;
	readonly branch: string;
	readonly base: string;
	readonly head: string;
	readonly orphanHead: string;
	readonly message: string;
	readonly changedPaths: string[];
	readonly deletedPaths: string[];
	readonly binaryPaths: string[];
	readonly bodies: Record<string, string>;
};

export type GitRangeFixture = {
	readonly directory: string;
	readonly base: string;
	readonly head: string;
	readonly changedPaths: string[];
	readonly binaryPaths: string[];
};

export function createFixtureEnvironment(): NodeJS.ProcessEnv {
	const environment: NodeJS.ProcessEnv = { ...process.env };
	environment["GIT_CONFIG_GLOBAL"] = process.platform === "win32" ? "nul" : "/dev/null";
	environment["GIT_CONFIG_NOSYSTEM"] = "1";
	environment["GIT_OPTIONAL_LOCKS"] = "0";
	for (const variable of GIT_REDIRECTING_VARIABLES) delete environment[variable];
	return environment;
}

export function limitRepositorySearch(root: string): void {
	const separator = process.platform === "win32" ? ";" : ":";
	const previous = process.env["GIT_CEILING_DIRECTORIES"];
	const paths = previous === undefined ? [] : previous.split(separator);
	paths.push(root.replace(/\\/gu, "/"));
	process.env["GIT_CEILING_DIRECTORIES"] = paths.join(separator);
}

export function runFixtureGit(directory: string, ...arguments_: string[]): string {
	const completed = spawnSync("git", arguments_, {
		cwd: directory,
		encoding: "utf8",
		shell: false,
		env: createFixtureEnvironment(),
	});
	if (completed.status !== 0) {
		throw new Error(`fixture git ${arguments_.join(" ")} failed: ${completed.stderr}`);
	}
	return completed.stdout;
}

/** Initialize a repository with the working branch checked out before the first commit. */
function initializeRepository(directory: string): void {
	runFixtureGit(directory, "init", "--quiet");
	runFixtureGit(directory, "symbolic-ref", "HEAD", `refs/heads/${GIT_BRANCH_NAME}`);
}

export function commitFixtureTree(directory: string, message: string): string {
	runFixtureGit(
		directory,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.invalid",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"--quiet",
		"--message",
		message,
	);
	return runFixtureGit(directory, "rev-parse", "HEAD").trim();
}

function createParentlessCommit(directory: string, message: string): string {
	const emptyTree = runFixtureGit(directory, "mktree").trim();
	return runFixtureGit(
		directory,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.invalid",
		"-c",
		"commit.gpgsign=false",
		"commit-tree",
		emptyTree,
		"-m",
		message,
	).trim();
}

export function createCommittedRepository(directory: string): GitRepositoryFixture {
	mkdirSync(join(directory, "src"), { recursive: true });
	initializeRepository(directory);
	writeFileSync(join(directory, GIT_SOURCE_PATH), GIT_BASE_CONTENT, "utf8");
	writeFileSync(join(directory, GIT_REMOVED_PATH), GIT_REMOVED_CONTENT, "utf8");
	writeFileSync(join(directory, GIT_RENAMED_FROM_PATH), GIT_RENAMED_CONTENT, "utf8");
	writeFileSync(join(directory, GIT_BINARY_PATH), GIT_BINARY_CONTENT);
	runFixtureGit(directory, "add", "--all");
	const base = commitFixtureTree(directory, GIT_BASE_MESSAGE);
	mkdirSync(join(directory, "assets"), { recursive: true });
	writeFileSync(join(directory, GIT_CHANGED_BINARY_PATH), GIT_CHANGED_BINARY_CONTENT);
	writeFileSync(join(directory, GIT_SOURCE_PATH), GIT_CHANGED_CONTENT, "utf8");
	runFixtureGit(directory, "rm", "--quiet", GIT_REMOVED_PATH);
	writeFileSync(join(directory, GIT_METACHARACTER_PATH), GIT_METACHARACTER_CONTENT, "utf8");
	runFixtureGit(directory, "mv", GIT_RENAMED_FROM_PATH, GIT_RENAMED_TO_PATH);
	runFixtureGit(directory, "add", "--all");
	const head = commitFixtureTree(directory, GIT_CHANGED_MESSAGE);
	const orphanHead = createParentlessCommit(directory, GIT_ORPHAN_MESSAGE);
	return {
		directory,
		branch: GIT_BRANCH_NAME,
		base,
		head,
		orphanHead,
		message: GIT_CHANGED_MESSAGE,
		changedPaths: [
			GIT_CHANGED_BINARY_PATH,
			GIT_SOURCE_PATH,
			GIT_REMOVED_PATH,
			GIT_METACHARACTER_PATH,
			GIT_RENAMED_TO_PATH,
		],
		deletedPaths: [GIT_REMOVED_PATH],
		binaryPaths: [GIT_CHANGED_BINARY_PATH],
		bodies: {
			[GIT_SOURCE_PATH]: GIT_CHANGED_CONTENT,
			[GIT_METACHARACTER_PATH]: GIT_METACHARACTER_CONTENT,
			[GIT_RENAMED_TO_PATH]: GIT_RENAMED_CONTENT,
		},
	};
}

export function createBinaryOnlyRepository(directory: string): GitRangeFixture {
	mkdirSync(join(directory, "src"), { recursive: true });
	initializeRepository(directory);
	writeFileSync(join(directory, GIT_SOURCE_PATH), GIT_BASE_CONTENT, "utf8");
	runFixtureGit(directory, "add", "--all");
	const base = commitFixtureTree(directory, GIT_BASE_MESSAGE);
	mkdirSync(join(directory, "assets"), { recursive: true });
	writeFileSync(join(directory, GIT_CHANGED_BINARY_PATH), GIT_CHANGED_BINARY_CONTENT);
	runFixtureGit(directory, "add", "--all");
	const head = commitFixtureTree(directory, GIT_CHANGED_MESSAGE);
	return {
		directory,
		base,
		head,
		changedPaths: [GIT_CHANGED_BINARY_PATH],
		binaryPaths: [GIT_CHANGED_BINARY_PATH],
	};
}

export function createMalformedTextRepository(directory: string): GitRangeFixture {
	mkdirSync(join(directory, "src"), { recursive: true });
	initializeRepository(directory);
	writeFileSync(join(directory, GIT_SOURCE_PATH), GIT_BASE_CONTENT, "utf8");
	runFixtureGit(directory, "add", "--all");
	const base = commitFixtureTree(directory, GIT_BASE_MESSAGE);
	mkdirSync(join(directory, "assets"), { recursive: true });
	writeFileSync(join(directory, GIT_CHANGED_BINARY_PATH), GIT_CHANGED_BINARY_CONTENT);
	writeFileSync(join(directory, GIT_MALFORMED_TEXT_PATH), GIT_MALFORMED_TEXT_CONTENT);
	runFixtureGit(directory, "add", "--all");
	const head = commitFixtureTree(directory, GIT_CHANGED_MESSAGE);
	return {
		directory,
		base,
		head,
		changedPaths: [GIT_CHANGED_BINARY_PATH, GIT_MALFORMED_TEXT_PATH],
		binaryPaths: [GIT_CHANGED_BINARY_PATH],
	};
}

export function createModeOnlyBinaryRepository(directory: string): GitRangeFixture {
	mkdirSync(join(directory, "assets"), { recursive: true });
	initializeRepository(directory);
	writeFileSync(join(directory, GIT_CHANGED_BINARY_PATH), GIT_CHANGED_BINARY_CONTENT);
	runFixtureGit(directory, "add", "--all");
	const base = commitFixtureTree(directory, GIT_BASE_MESSAGE);
	runFixtureGit(directory, "update-index", "--chmod=+x", GIT_CHANGED_BINARY_PATH);
	const head = commitFixtureTree(directory, GIT_CHANGED_MESSAGE);
	return {
		directory,
		base,
		head,
		changedPaths: [GIT_CHANGED_BINARY_PATH],
		binaryPaths: [GIT_CHANGED_BINARY_PATH],
	};
}

export function createBinaryRenameRepository(directory: string): GitRangeFixture {
	mkdirSync(join(directory, "assets"), { recursive: true });
	initializeRepository(directory);
	writeFileSync(join(directory, GIT_CHANGED_BINARY_PATH), GIT_CHANGED_BINARY_CONTENT);
	runFixtureGit(directory, "add", "--all");
	const base = commitFixtureTree(directory, GIT_BASE_MESSAGE);
	runFixtureGit(directory, "mv", GIT_CHANGED_BINARY_PATH, GIT_RENAMED_BINARY_PATH);
	runFixtureGit(directory, "add", "--all");
	const head = commitFixtureTree(directory, GIT_CHANGED_MESSAGE);
	return {
		directory,
		base,
		head,
		changedPaths: [GIT_RENAMED_BINARY_PATH],
		binaryPaths: [GIT_CHANGED_BINARY_PATH, GIT_RENAMED_BINARY_PATH],
	};
}

export function createTruncatedStatusPayload(): string {
	return `R100\0${GIT_RENAMED_FROM_PATH}\0`;
}

export function createTruncatedNumstatPayload(): string {
	return `-\t${GIT_CHANGED_BINARY_PATH}\0`;
}
