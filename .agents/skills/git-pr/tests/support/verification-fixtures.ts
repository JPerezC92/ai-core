/** Shared fixtures for attribution scanning, Git repository reads and persisted verification. */

import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { ScanAttribution } from "#scripts/attribution_scan/application/scan_attribution.ts";
import { PolicyValidationError, SnapshotValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { AttributionPolicy, ChangedFile, ScanResult, Snapshot } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy } from "#scripts/attribution_scan/domain/validation.ts";
import { decodePolicy } from "#scripts/attribution_scan/infrastructure/adapters/policy_document.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import type { Publication } from "#scripts/pr_content/domain/records.ts";
import type { PersistedCapture } from "#scripts/pr_verification/domain/records.ts";

import { HEAD_SHA, makeReviewPublication, makeSingleStagePublication } from "./publication-fixtures.ts";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const FIXTURE_HEAD_SHA = HEAD_SHA;
export const APPROVED_POLICY_PATH = resolve(skillRoot, "references", "_attribution-patterns.json");

/** Load the checked-in attribution policy from this skill's references directory. */
export function loadApprovedPolicy(): AttributionPolicy {
	const value: unknown = JSON.parse(readFileSync(APPROVED_POLICY_PATH, "utf8"));
	const policy = decodePolicy(value);
	if (policy instanceof PolicyValidationError || validatePolicy(policy) !== undefined) {
		throw new Error("the approved attribution policy must validate");
	}
	return policy;
}

/** Build a synthetic policy whose values carry no approved policy text. */
export function makeSyntheticPolicy(): AttributionPolicy {
	return {
		schema: 1,
		self_excluded_file: "policy.json",
		markers: ["Synthetic attribution:"],
		identities: ["Synthetic author"],
	};
}

export function makeCaseFoldedIdentityPolicy(): AttributionPolicy {
	return { ...makeSyntheticPolicy(), identities: ["Straße"] };
}

export function makeCaseFoldedAttributionLine(policy: AttributionPolicy): string {
	return `${policy.markers[0]!} STRASSE`;
}

export function makeAttributionLine(policy: AttributionPolicy, markerIndex = 0, identityIndex = 0): string {
	return `${policy.markers[markerIndex]!} ${policy.identities[identityIndex]!}`;
}

export function makeOrdinaryIdentityMention(policy: AttributionPolicy): string {
	return `Documentation mentions ${policy.identities[0]!} here.`;
}

function swapCase(text: string): string {
	return text.replace(/[a-zA-Z]/gu, (character) =>
		character === character.toLowerCase() ? character.toUpperCase() : character.toLowerCase(),
	);
}

export function makeMultilineMatchingContents(policy: AttributionPolicy): {
	artifactContent: string;
	fileContent: string;
} {
	const line = swapCase(makeAttributionLine(policy));
	return { artifactContent: `intro\n\n${line}`, fileContent: `first\n${line}` };
}

export function makeChangedFile(path = "README.md", content = ""): ChangedFile {
	return { path, content };
}

export function makeChangedFiles(...entries: ChangedFile[]): ChangedFile[] {
	return [...entries];
}

export function makeSnapshot(
	changedFiles: readonly ChangedFile[] = [],
	artifactContent?: { readonly surface: string; readonly content: string },
	prNumber: number | null = 80,
): Snapshot {
	const artifacts = [
		{
			surface: "pr-title",
			source: prNumber === null ? "PR title" : `PR #${prNumber} title`,
			content: "Routine update",
		},
		{ surface: "pr-body", source: prNumber === null ? "PR body" : `PR #${prNumber} body`, content: "" },
		{ surface: "commit-message", source: FIXTURE_HEAD_SHA, content: "Routine update" },
	];
	if (artifactContent !== undefined) {
		for (const artifact of artifacts) {
			if (artifact.surface === artifactContent.surface) {
				artifact.content = artifactContent.content;
				break;
			}
		}
	}
	return {
		schema: 1,
		pr_number: prNumber,
		head_sha: FIXTURE_HEAD_SHA,
		base: "origin/main",
		artifacts,
		changed_files: [...changedFiles],
	};
}

export function makeCompleteSnapshot(prNumber: number | null = 80): Snapshot {
	return makeSnapshot(makeChangedFiles(makeChangedFile()), undefined, prNumber);
}

export function makeSnapshotWithArtifactContent(
	surface: string,
	content: string,
	changedFiles: readonly ChangedFile[] = [],
): Snapshot {
	return makeSnapshot(changedFiles, { surface, content });
}

export function makeMalformedPolicy(
	policy: AttributionPolicy,
	emptyField: "markers" | "identities" = "markers",
): Record<string, unknown> {
	return { ...policy, [emptyField]: [] };
}

export function scanAttribution(snapshot: Snapshot, policy: AttributionPolicy): ScanResult {
	const result = new ScanAttribution().execute({ snapshot, policy });
	if (result instanceof PolicyValidationError || result instanceof SnapshotValidationError) {
		throw new Error(`expected a scan result, received ${result.code}: ${result.message}`);
	}
	return result;
}

/** Build a persisted GitHub capture matching one publication record. */
export function makePersistedCapture(
	publication: Publication = makeReviewPublication(),
	overrides: Partial<PersistedCapture> = {},
): PersistedCapture {
	const base = publication.review?.baseRef ?? "main";
	const normalizedBase = base.startsWith("origin/") ? base.slice("origin/".length) : base;
	return {
		number: publication.review?.prNumber ?? 12,
		headRefOid: publication.review?.headSha ?? FIXTURE_HEAD_SHA,
		baseRefName: normalizedBase,
		headRefName: "feat/review/prepare-publication",
		state: "OPEN",
		title: publication.title,
		body: renderPublication(publication),
		...overrides,
	};
}

/** Build a single-stage persisted capture for a publication without `review.prNumber`. */
export function makeSingleStageCapture(
	publication: Publication = makeSingleStagePublication(),
	prNumber = 42,
	overrides: Partial<PersistedCapture> = {},
): PersistedCapture {
	return makePersistedCapture(publication, { number: prNumber, ...overrides });
}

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
export const GIT_BASE_MESSAGE = "feat: add source files";
export const GIT_CHANGED_MESSAGE = "feat: change source files";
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
	runFixtureGit(directory, "init", "--quiet");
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
	runFixtureGit(directory, "init", "--quiet");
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
	runFixtureGit(directory, "init", "--quiet");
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
	runFixtureGit(directory, "init", "--quiet");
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
	runFixtureGit(directory, "init", "--quiet");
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
