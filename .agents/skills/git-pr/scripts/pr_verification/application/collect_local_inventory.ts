/** Collect the local Git inventory and the exact paths the commit range changed. */

import type { Artifact, ChangedFile } from "#scripts/attribution_scan/domain/records.ts";
import { validateSnapshot } from "#scripts/attribution_scan/domain/validation.ts";
import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { CollectedInventory, LocalInventory } from "#scripts/pr_verification/domain/records.ts";

const HEAD_REVISION = "HEAD";

export class CollectLocalInventory {
	readonly #reader: GitInventoryPort;

	constructor(reader: GitInventoryPort) {
		this.#reader = reader;
	}

	/** Collect the immutable local inventory without writing any file to disk. */
	execute(prNumber: number | null, base: string): CollectedInventory | VerificationError {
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
		const inventory: LocalInventory = {
			schema: 1,
			pr_number: prNumber,
			head_sha: head,
			base,
			commit_messages: commitMessages,
			changed_files: changedFiles,
		};
		const invalid = validateSnapshot({
			schema: inventory.schema,
			pr_number: inventory.pr_number,
			head_sha: inventory.head_sha,
			base: inventory.base,
			artifacts: [
				{ surface: "pr-title", source: "local title validation boundary", content: "" },
				{ surface: "pr-body", source: "local body validation boundary", content: "" },
				...inventory.commit_messages,
			],
			changed_files: inventory.changed_files,
		});
		if (invalid !== undefined) {
			return new VerificationError("SNAPSHOT_INVALID", invalid.message);
		}
		return { inventory, paths: [...paths] };
	}
}
