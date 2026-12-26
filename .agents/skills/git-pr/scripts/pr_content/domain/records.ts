/** Typed publication records and the business failures they can carry. */

/** An observed result for one test-plan item, kept in human prose fields. */
export interface TestEvidence {
	readonly label: string;
	readonly method: string;
	readonly result: string;
	readonly executor: string;
}

/**
 * The provenance of one decision.
 *
 * A decision records a claim to verify; it never authenticates itself.
 */
export interface PublicationDecision {
	readonly actor: string;
	readonly date: string;
	readonly statement: string;
	readonly evidence: string;
	readonly destination?: string;
}

export type TestStatus = "PENDING" | "PASSED" | "FAILED" | "NOT_APPLICABLE";

/** One test-plan item and the explicit state its author recorded. */
export interface TestPlanItem {
	readonly text: string;
	readonly status: TestStatus;
	readonly evidence?: TestEvidence;
	readonly decision?: PublicationDecision;
}

export type FindingSeverity = "BLOCK" | "ADVISORY";

export type FindingLevel = "low";

export type FindingStatus = "OPEN" | "IN PROGRESS" | "FIXED" | "DEFERRED" | "REJECTED";

/** One review finding and the decisions that apply to it. */
export interface PublicationFinding {
	readonly id: string;
	readonly summary: string;
	readonly severity: FindingSeverity;
	readonly level?: FindingLevel;
	readonly status: FindingStatus;
	readonly evidence: string;
	readonly resolution: string;
	readonly acceptance?: PublicationDecision;
	readonly deferral?: PublicationDecision;
}

/** An authorized follow-up that is not already a deferred finding. */
export interface PublicationDebt extends PublicationDecision {
	readonly target: string;
	readonly destination: string;
}

export const RISK_LEVELS = ["low", "medium", "high"] as const;

export type RiskLevel = (typeof RISK_LEVELS)[number];

/** The overall merge risk of the pull request, separate from individual findings. */
export interface ChangeRisk {
	readonly level: RiskLevel;
	readonly summary: string;
}

/** The observable contrast between the state before and after the change. */
export interface BeforeAfter {
	readonly before: string;
	readonly after: string;
}

export type VerdictKind = "PASS" | "ADVISORY" | "BLOCK";

/** The review record of one pull request at one immutable head. */
export interface ReviewRecord {
	readonly prNumber?: number;
	readonly headSha: string;
	readonly baseRef: string;
	readonly findings: readonly PublicationFinding[];
	readonly debt: readonly PublicationDebt[];
	readonly verdict?: { readonly kind: VerdictKind; readonly basis: string };
}

/** The single structured publication input of one pull request. */
export interface Publication {
	readonly schemaVersion: 2;
	readonly title: string;
	readonly why: readonly string[];
	readonly whatChanged: readonly string[];
	readonly beforeAfter: BeforeAfter;
	readonly breakingChanges?: { readonly description: string; readonly migration: string };
	readonly testPlan: readonly TestPlanItem[];
	readonly risk?: ChangeRisk;
	readonly followUpActions?: readonly string[];
	readonly relatedIssues?: readonly string[];
	readonly review?: ReviewRecord;
}

export const PUBLICATION_CODE = {
	inputInvalid: "INPUT_INVALID",
	bodyInvalid: "BODY_INVALID",
} as const;

export type PublicationErrorCode = (typeof PUBLICATION_CODE)[keyof typeof PUBLICATION_CODE];

/** A stable rejection code and explanation returned as a value. */
export interface PublicationError {
	readonly code: PublicationErrorCode;
	readonly message: string;
}

/** The metadata of one publication body rendered to disk. */
export interface RenderedPublication {
	readonly title: string;
	readonly headSha?: string;
	readonly prNumber?: number;
}

export function publicationError(code: PublicationErrorCode, message: string): PublicationError {
	return { code, message };
}

/** Narrow a value to a returned business failure. */
export function isPublicationError(value: unknown): value is PublicationError {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as PublicationError).code === "string" &&
		typeof (value as PublicationError).message === "string"
	);
}
