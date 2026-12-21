import { describe, expect, it } from "vitest";

import { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import { FIXTURE_HEAD_SHA } from "#tests/support/verification-fixtures.ts";

const FIXTURE_BRANCH = "feat/review/prepare-publication";

const HEAD_REVISION = "HEAD";
const ANCESTOR_COMMIT = "b".repeat(40);
const RESOLVED_BASE_COMMIT = "c".repeat(40);
const BASE_REF = "origin/main";

type InventoryDefect =
	| "empty-range"
	| "unresolved-base"
	| "unresolved-head"
	| "merge-base-unresolved"
	| "no-paths"
	| "path-set-mismatch";

class RecordingReader implements GitInventoryPort {
	readonly mergeBaseArguments: Array<[string, string]> = [];
	readonly commitRanges: Array<[string, string]> = [];
	readonly pathRanges: Array<[string, string]> = [];
	readonly readPaths: string[] = [];
	readonly #revisions: Map<string, string | null>;
	readonly #ancestor: string | null;
	readonly #commits: string[];
	readonly #changedPaths: string[];
	readonly #deletedPaths: string[];
	readonly #binaryPaths: string[];
	readonly #messages: Map<string, string>;
	readonly #bodies: Map<string, string>;
	readonly #branch: string | null;
	readonly #nonMergeSubjects: string[];

	constructor(options: {
		revisions: Map<string, string | null>;
		ancestor: string | null;
		commits: string[];
		changedPaths: string[];
		deletedPaths: string[];
		binaryPaths?: string[];
		messages: Map<string, string>;
		bodies: Map<string, string>;
		branch?: string | null;
		nonMergeSubjects?: string[];
	}) {
		this.#revisions = options.revisions;
		this.#ancestor = options.ancestor;
		this.#commits = options.commits;
		this.#changedPaths = options.changedPaths;
		this.#deletedPaths = options.deletedPaths;
		this.#binaryPaths = options.binaryPaths ?? [];
		this.#messages = options.messages;
		this.#bodies = options.bodies;
		this.#branch = options.branch === undefined ? FIXTURE_BRANCH : options.branch;
		this.#nonMergeSubjects =
			options.nonMergeSubjects ?? [...options.messages.values()].map((message) => message.split("\n")[0] ?? "");
	}

	resolveCommit(revision: string): string | null {
		return this.#revisions.get(revision) ?? null;
	}

	currentBranch(): string | null {
		return this.#branch;
	}

	mergeBase(first: string, second: string): string | null {
		this.mergeBaseArguments.push([first, second]);
		return this.#ancestor;
	}

	listCommits(ancestor: string, head: string): string[] {
		this.commitRanges.push([ancestor, head]);
		return [...this.#commits];
	}

	listNonMergeSubjects(): string[] {
		return [...this.#nonMergeSubjects];
	}

	readMessage(commit: string): string {
		const message = this.#messages.get(commit);
		if (message === undefined) throw new Error(`no configured message for ${commit}`);
		return message;
	}

	listChangedPaths(ancestor: string, head: string): string[] {
		this.pathRanges.push([ancestor, head]);
		return [...this.#changedPaths];
	}

	listDeletedPaths(): string[] {
		return [...this.#deletedPaths];
	}

	listBinaryPaths(): string[] {
		return [...this.#binaryPaths];
	}

	readFile(_commit: string, path: string): string {
		this.readPaths.push(path);
		const body = this.#bodies.get(path);
		if (body === undefined) throw new Error(`no configured body for ${path}`);
		return body;
	}

	readFileIfPresent(_commit: string, path: string): string | null {
		return this.#bodies.get(path) ?? null;
	}
}

function createReader(defect?: InventoryDefect): RecordingReader {
	const changedPaths = ["src/current.py", "src/deleted.py"];
	const revisions = new Map<string, string | null>([
		[HEAD_REVISION, FIXTURE_HEAD_SHA],
		[BASE_REF, RESOLVED_BASE_COMMIT],
	]);
	let commits = [FIXTURE_HEAD_SHA];
	let ancestor: string | null = ANCESTOR_COMMIT;
	let deletedPaths = ["src/deleted.py"];
	if (defect === "empty-range") commits = [];
	else if (defect === "unresolved-head") revisions.set(HEAD_REVISION, null);
	else if (defect === "unresolved-base") revisions.set(BASE_REF, null);
	else if (defect === "merge-base-unresolved") ancestor = null;
	else if (defect === "no-paths") changedPaths.length = 0;
	else if (defect === "path-set-mismatch") deletedPaths = ["src/unlisted.py"];
	return new RecordingReader({
		revisions,
		ancestor,
		commits,
		changedPaths,
		deletedPaths,
		messages: new Map([[FIXTURE_HEAD_SHA, "feat(review): prepare publication"]]),
		bodies: new Map([["src/current.py", "value = 1\n"]]),
	});
}

describe("CollectLocalInventory.execute", () => {
	it("collects the local inventory with a null PR number and retains deleted paths", () => {
		const reader = createReader();

		const result = new CollectLocalInventory(reader).execute(null, BASE_REF);

		expect(result).toEqual({
			schema: 1,
			pr_number: null,
			head_sha: FIXTURE_HEAD_SHA,
			base: BASE_REF,
			branch: FIXTURE_BRANCH,
			non_merge_subjects: ["feat(review): prepare publication"],
			commit_messages: [
				{
					surface: "commit-message",
					source: FIXTURE_HEAD_SHA,
					content: "feat(review): prepare publication",
				},
			],
			changed_files: [
				{ path: "src/current.py", content: "value = 1\n" },
				{ path: "src/deleted.py", content: "" },
			],
		});
		expect(reader.mergeBaseArguments).toEqual([[RESOLVED_BASE_COMMIT, FIXTURE_HEAD_SHA]]);
		expect(reader.commitRanges).toEqual([[ANCESTOR_COMMIT, FIXTURE_HEAD_SHA]]);
		expect(reader.pathRanges).toEqual([[ANCESTOR_COMMIT, FIXTURE_HEAD_SHA]]);
	});

	it("rejects an unresolved head, an unresolved base ref and an unresolved merge base", () => {
		for (const defect of ["unresolved-head", "unresolved-base", "merge-base-unresolved"] as const) {
			const result = new CollectLocalInventory(createReader(defect)).execute(null, BASE_REF);

			expect(result).toBeInstanceOf(VerificationError);
			expect(result).toMatchObject({
				code: defect === "merge-base-unresolved" ? "GIT_MERGE_BASE_UNRESOLVED" : "GIT_REVISION_UNRESOLVED",
			});
		}
	});

	it("rejects an empty commit range and an empty changed path list", () => {
		const emptyRange = new CollectLocalInventory(createReader("empty-range")).execute(null, BASE_REF);
		expect(emptyRange).toBeInstanceOf(VerificationError);
		expect(emptyRange).toMatchObject({ code: "GIT_COMMIT_RANGE_EMPTY" });

		const noPaths = new CollectLocalInventory(createReader("no-paths")).execute(null, BASE_REF);
		expect(noPaths).toBeInstanceOf(VerificationError);
		expect(noPaths).toMatchObject({ code: "GIT_PATHS_EMPTY" });
	});

	it("rejects a deleted path outside the changed path inventory", () => {
		const result = new CollectLocalInventory(createReader("path-set-mismatch")).execute(null, BASE_REF);

		expect(result).toBeInstanceOf(VerificationError);
		expect(result).toMatchObject({ code: "SNAPSHOT_PATHS_MISMATCH" });
	});

	it("retains a binary path with an empty body and never reads its text", () => {
		const binaryPath = "assets/evidence.png";
		const reader = new RecordingReader({
			revisions: new Map<string, string | null>([
				[HEAD_REVISION, FIXTURE_HEAD_SHA],
				[BASE_REF, RESOLVED_BASE_COMMIT],
			]),
			ancestor: ANCESTOR_COMMIT,
			commits: [FIXTURE_HEAD_SHA],
			changedPaths: ["src/current.py", binaryPath],
			deletedPaths: [],
			binaryPaths: [binaryPath],
			messages: new Map([[FIXTURE_HEAD_SHA, "feat(review): add binary"]]),
			bodies: new Map([["src/current.py", "value = 1\n"]]),
		});

		const result = new CollectLocalInventory(reader).execute(80, BASE_REF);

		expect(result).toMatchObject({
			pr_number: 80,
			changed_files: [
				{ path: "src/current.py", content: "value = 1\n" },
				{ path: binaryPath, content: "" },
			],
		});
		expect(reader.readPaths).toEqual(["src/current.py"]);
	});
});
