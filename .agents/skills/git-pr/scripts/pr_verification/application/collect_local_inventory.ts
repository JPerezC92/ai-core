/** Collect the local Git inventory for one commit range. */

import { ARTIFACT_SURFACE } from "#scripts/attribution_scan/domain/records.ts";
import type { Artifact, ChangedFile } from "#scripts/attribution_scan/domain/records.ts";
import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";
import { VERIFICATION_CODE, VerificationError } from "#scripts/pr_verification/domain/records.ts";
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
			return new VerificationError(VERIFICATION_CODE.revisionUnresolved, "HEAD must resolve to a commit");
		}
		const resolvedBase = this.#reader.resolveCommit(base);
		if (resolvedBase === null) {
			return new VerificationError(
				VERIFICATION_CODE.revisionUnresolved,
				`base ref must resolve to a commit: ${base}`,
			);
		}
		const ancestor = this.#reader.mergeBase(resolvedBase, head);
		if (ancestor === null) {
			return new VerificationError(
				VERIFICATION_CODE.mergeBaseUnresolved,
				"base ref and HEAD share no common ancestor",
			);
		}
		const commits = this.#reader.listCommits(ancestor, head);
		if (commits.length === 0) {
			return new VerificationError(
				VERIFICATION_CODE.commitRangeEmpty,
				"the commit range between base and HEAD is empty",
			);
		}
		const paths = this.#reader.listChangedPaths(ancestor, head);
		if (paths.length === 0) {
			return new VerificationError(VERIFICATION_CODE.pathsEmpty, "the commit range changes no path");
		}
		const deleted = new Set(this.#reader.listDeletedPaths(ancestor, head));
		if (![...deleted].every((path) => paths.includes(path))) {
			return new VerificationError(
				VERIFICATION_CODE.snapshotPathsMismatch,
				"deleted paths must belong to the changed path inventory",
			);
		}
		const binary = new Set(this.#reader.listBinaryPaths(ancestor, head));
		const changedFiles: ChangedFile[] = paths.map((path) => ({
			path,
			content: deleted.has(path) || binary.has(path) ? "" : this.#reader.readFile(head, path),
		}));
		const commitMessages: Artifact[] = commits.map((commit) => ({
			surface: ARTIFACT_SURFACE.commitMessage,
			source: commit,
			content: this.#reader.readMessage(commit),
		}));
		return {
			schema: 1,
			prNumber,
			headSha: head,
			base,
			branch: this.#reader.currentBranch(),
			nonMergeSubjects: this.#reader.listNonMergeSubjects(ancestor, head),
			commitMessages,
			changedFiles,
		};
	}
}
