/** Typed records and returned failures for local checking and persisted verification. */

import type {
	Artifact,
	ChangedFile,
	Exclusion,
	Match,
	PolicyValidationError,
	SnapshotValidationError,
} from "#scripts/attribution_scan/domain/records.ts";
import type { PublicationErrorCode } from "#scripts/pr_content/domain/records.ts";

/** Validated immutable local Git inventory for one commit range. */
export interface LocalInventory {
	readonly schema: 1;
	readonly prNumber: number | null;
	readonly headSha: string;
	readonly base: string;
	readonly branch: string | null;
	readonly nonMergeSubjects: readonly string[];
	readonly commitMessages: readonly Artifact[];
	readonly changedFiles: readonly ChangedFile[];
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

/** A clean pre-publication local check and attribution scan. */
export interface LocalCheckResult {
	readonly prNumber: number | null;
	readonly headSha: string;
	readonly base: string;
	readonly matches: readonly Match[];
	readonly exclusions: readonly Exclusion[];
}

/** A verified post-publication persisted pull-request check. */
export interface VerificationResult {
	readonly prNumber: number;
	readonly headSha: string;
	readonly baseRefName: string;
	readonly title: string;
	readonly matches: readonly Match[];
}

export const VERIFICATION_CODE = {
	attributionDetected: "ATTRIBUTION_DETECTED",
	bodyStale: "BODY_STALE",
	branchNameInvalid: "BRANCH_NAME_INVALID",
	commitSubjectInvalid: "COMMIT_SUBJECT_INVALID",
	debtEntryMissing: "DEBT_ENTRY_MISSING",
	commitRangeEmpty: "GIT_COMMIT_RANGE_EMPTY",
	mergeBaseUnresolved: "GIT_MERGE_BASE_UNRESOLVED",
	pathsEmpty: "GIT_PATHS_EMPTY",
	revisionUnresolved: "GIT_REVISION_UNRESOLVED",
	headMismatch: "HEAD_MISMATCH",
	readbackDiverged: "READBACK_DIVERGED",
	snapshotPathsMismatch: "SNAPSHOT_PATHS_MISMATCH",
} as const;

export type VerificationErrorCode =
	| (typeof VERIFICATION_CODE)[keyof typeof VERIFICATION_CODE]
	| PublicationErrorCode
	| PolicyValidationError["code"]
	| SnapshotValidationError["code"];

/** A rejection the delivery channel words with its own option names. */
export const VERIFICATION_REASON = {
	expectedHeadRequired: "EXPECTED_HEAD_REQUIRED",
	expectedPrConflict: "EXPECTED_PR_CONFLICT",
} as const;

export type VerificationReason = (typeof VERIFICATION_REASON)[keyof typeof VERIFICATION_REASON];

/** Additional details attached to a rejection. */
export interface VerificationErrorDetails {
	readonly reason?: VerificationReason;
	readonly prNumber?: number | null;
	readonly headSha?: string;
	readonly base?: string;
	readonly matches?: readonly Match[];
	readonly exclusions?: readonly Exclusion[];
}

/** Return a stable rejection code and explanation without throwing it. */
export class VerificationError {
	readonly code: VerificationErrorCode;
	readonly message: string;
	readonly details: VerificationErrorDetails | undefined;

	constructor(code: VerificationErrorCode, message: string, details?: VerificationErrorDetails) {
		this.code = code;
		this.message = message;
		this.details = details;
	}
}
