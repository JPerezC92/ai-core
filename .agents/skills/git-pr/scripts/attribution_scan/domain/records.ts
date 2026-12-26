/** Define attribution policy, scan target, match and error records. */

/** The three artifact surfaces a complete local scan target may carry. */
export const ARTIFACT_SURFACE = {
	prTitle: "pr-title",
	prBody: "pr-body",
	commitMessage: "commit-message",
} as const;

export type ArtifactSurface = (typeof ARTIFACT_SURFACE)[keyof typeof ARTIFACT_SURFACE];

/** The surface a match reports when it comes from a changed-file body. */
export const CHANGED_FILE_SURFACE = "changed-file";

/** The validated markers and identities used by the scanner. */
export interface AttributionPolicy {
	readonly schema: number;
	readonly selfExcludedFile: string;
	readonly markers: readonly string[];
	readonly identities: readonly string[];
}

/** One complete PR or commit-message text artifact. */
export interface Artifact {
	readonly surface: string;
	readonly source: string;
	readonly content: string;
}

/** One changed-file body in the immutable local inventory. */
export interface ChangedFile {
	readonly path: string;
	readonly content: string;
}

/** The complete in-memory pull-request content evaluated by the scanner. */
export interface Snapshot {
	readonly schema: number;
	readonly prNumber: number | null;
	readonly headSha: string;
	readonly base: string;
	readonly artifacts: readonly Artifact[];
	readonly changedFiles: readonly ChangedFile[];
}

/** A line-level attribution finding without source-text disclosure. */
export interface Match {
	readonly surface: string;
	readonly source: string | null;
	readonly path: string | null;
	readonly line: number;
	readonly marker: string;
	readonly identity: string;
}

/** The one policy-file exclusion applied to changed-file bodies. */
export interface Exclusion {
	readonly path: string;
	readonly reason: string;
}

/** Deterministic scan metadata, findings and applied exclusions. */
export interface ScanResult {
	readonly prNumber: number | null;
	readonly headSha: string;
	readonly base: string;
	readonly matches: readonly Match[];
	readonly exclusions: readonly Exclusion[];
}

/** Describe a rejected policy as a returned business-error value. */
export class PolicyValidationError {
	readonly code = "POLICY_INVALID" as const;
	readonly message: string;

	constructor(message: string) {
		this.message = message;
	}
}

/** Describe a rejected scan snapshot as a returned business-error value. */
export class SnapshotValidationError {
	readonly code = "SNAPSHOT_INVALID" as const;
	readonly message: string;

	constructor(message: string) {
		this.message = message;
	}
}
