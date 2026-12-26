/** Domain-owned capability contracts for local Git reads, policy loading and capture reads. */

import type { AttributionPolicy, PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { PersistedCapture, VerificationError } from "#scripts/pr_verification/domain/records.ts";

/** The read-only Git inventory port used by pre-publication checks. */
export interface GitInventoryPort {
	/** Return the object id a revision resolves to, or absence. */
	resolveCommit(revision: string): string | null;
	/** Return the common ancestor of two revisions, or absence. */
	mergeBase(first: string, second: string): string | null;
	/** Return the checked-out branch name, or absence when HEAD is detached. */
	currentBranch(): string | null;
	/** Return the commit ids contained between an ancestor and a head commit. */
	listCommits(ancestor: string, head: string): readonly string[];
	/** Return the subject line of every non-merge commit in the range. */
	listNonMergeSubjects(ancestor: string, head: string): readonly string[];
	/** Return one commit message. */
	readMessage(commit: string): string;
	/** Return the exact changed path inventory, including deleted paths. */
	listChangedPaths(ancestor: string, head: string): readonly string[];
	/** Return the paths the range deletes, so no body is read for them. */
	listDeletedPaths(ancestor: string, head: string): readonly string[];
	/** Return the paths the range changes as binary, so no body is read for them. */
	listBinaryPaths(ancestor: string, head: string): readonly string[];
	/** Return one file body as committed at the supplied commit. */
	readFile(commit: string, path: string): string;
	/** Return one committed file body, or absence when the commit does not contain that path. */
	readFileIfPresent(commit: string, path: string): string | null;
}

/** Read one committed file, for checks that cite repository records. */
export type CommittedFileReader = Pick<GitInventoryPort, "readFileIfPresent">;

export interface AttributionPolicyReader {
	/** Read and decode one attribution policy document from a caller-named path. */
	readPolicy(path: string): AttributionPolicy | PolicyValidationError;
}

export interface TextReader {
	/** Read UTF-8 text from a caller-named file path without newline or BOM translation. */
	readText(path: string): string;
}

export interface PersistedCaptureReader {
	/** Read and decode one persisted pull-request capture supplied by the caller. */
	readCapture(): PersistedCapture | VerificationError;
}
