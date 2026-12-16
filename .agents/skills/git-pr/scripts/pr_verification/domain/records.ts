/** Typed records and returned failures for local checking and persisted verification. */

import type { Artifact, ChangedFile, Exclusion, Match } from "#scripts/attribution_scan/domain/records.ts";

/** Validated immutable local Git inventory for one commit range. */
export interface LocalInventory {
	readonly schema: 1;
	readonly pr_number: number | null;
	readonly head_sha: string;
	readonly base: string;
	readonly commit_messages: readonly Artifact[];
	readonly changed_files: readonly ChangedFile[];
}

/** The collected local Git inventory and the exact paths the commit range changed. */
export interface CollectedInventory {
	readonly inventory: LocalInventory;
	readonly paths: readonly string[];
}

/** The seven required fields of a live persisted pull-request capture from GitHub. */
export interface PersistedCapture {
	readonly number: number;
	readonly headRefOid: string;
	readonly baseRefName: string;
	readonly headRefName: string;
	readonly state: string;
	readonly title: string;
	readonly body: string;
}

/** Result of a clean pre-publication local check and attribution scan. */
export interface LocalCheckResult {
	readonly status: "clean";
	readonly command: "check-local";
	readonly pr_number: number | null;
	readonly head_sha: string;
	readonly base: string;
	readonly matches: readonly Match[];
	readonly exclusions: readonly Exclusion[];
}

/** Result of a verified post-publication persisted pull-request check. */
export interface VerificationResult {
	readonly status: "verified";
	readonly command: "verify";
	readonly prNumber: number;
	readonly headSha: string;
	readonly baseRefName: string;
	readonly title: string;
	readonly matches: readonly Match[];
}

/** Additional scan details attached when an attribution match causes rejection. */
export interface VerificationErrorDetails {
	readonly pr_number?: number | null;
	readonly head_sha?: string;
	readonly base?: string;
	readonly matches?: readonly Match[];
	readonly exclusions?: readonly Exclusion[];
}

/** Return a stable rejection code and explanation without throwing it. */
export class VerificationError {
	readonly code: string;
	readonly message: string;
	readonly details: VerificationErrorDetails | undefined;

	constructor(code: string, message: string, details?: VerificationErrorDetails) {
		this.code = code;
		this.message = message;
		this.details = details;
	}
}
