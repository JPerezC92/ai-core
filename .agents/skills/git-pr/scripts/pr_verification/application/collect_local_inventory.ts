/** Collect the local Git inventory for one commit range. */

import type { Artifact, ChangedFile } from "#scripts/attribution_scan/domain/records.ts";
import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { LocalInventory } from "#scripts/pr_verification/domain/records.ts";

const HEAD_REVISION = "HEAD";

export class CollectLocalInventory {
	readonly #reader: GitInventoryPort;

	constructor(reader: GitInventoryPort) {
		this.#reader = reader;
	}

	/** Collect the immutable local inventory without writing any file to disk. */
	execute(prNumber: number | null, base: string): LocalInventory | VerificationError {
		const head = this.#reader.resolveCommit(HEAD_REVISION);
		if (head === null) {
			return new VerificationError("GIT_REVISION_UNRESOLVED", "HEAD must resolve to a commit");
		}
		const resolvedBase = this.#reader.resolveCommit(base);
		if (resolvedBase === null) {
			return new VerificationError("GIT_REVISION_UNRESOLVED", `base ref must resolve to a commit: ${base}`);
		}
		const ancestor = this.#reader.mergeBase(resolvedBase, head);
		if (ancestor === null) {
			return new VerificationError("GIT_MERGE_BASE_UNRESOLVED", "base ref and HEAD share no common ancestor");
		}
		const commits = this.#reader.listCommits(ancestor, head);
		if (commits.length === 0) {
			return new VerificationError("GIT_COMMIT_RANGE_EMPTY", "the commit range between base and HEAD is empty");
		}
		const paths = this.#reader.listChangedPaths(ancestor, head);
		if (paths.length === 0) {
			return new VerificationError("GIT_PATHS_EMPTY", "the commit range changes no path");
		}
		const deleted = new Set(this.#reader.listDeletedPaths(ancestor, head));
		if (![...deleted].every((path) => paths.includes(path))) {
			return new VerificationError(
				"SNAPSHOT_PATHS_MISMATCH",
				"deleted paths must belong to the changed path inventory",
			);
		}
		const binary = new Set(this.#reader.listBinaryPaths(ancestor, head));
		const changedFiles: ChangedFile[] = paths.map((path) => ({
			path,
			content: deleted.has(path) || binary.has(path) ? "" : this.#reader.readFile(head, path),
		}));
		const commitMessages: Artifact[] = commits.map((commit) => ({
			surface: "commit-message",
			source: commit,
			content: this.#reader.readMessage(commit),
		}));
		return {
			schema: 1,
			pr_number: prNumber,
			head_sha: head,
			base,
			branch: this.#reader.currentBranch(),
			non_merge_subjects: this.#reader.listNonMergeSubjects(ancestor, head),
			commit_messages: commitMessages,
			changed_files: changedFiles,
		};
	}

	/** Read one committed file body at the supplied commit, or report its absence. */
	readCommittedFile(commit: string, path: string): string | null {
		return this.#reader.readFileIfPresent(commit, path);
	}
}
