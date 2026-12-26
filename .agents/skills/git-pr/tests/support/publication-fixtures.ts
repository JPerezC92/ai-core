/** Shared fixtures for pull-request publication preparation. */

import { RenderPublication } from "#scripts/pr_content/application/render_publication.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import type {
	Publication,
	PublicationDebt,
	PublicationDecision,
	PublicationFinding,
	TestEvidence,
} from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";

export const HEAD_SHA = "abc1234def5678abc1234def5678abc1234def56";
export const BASE_REF = "main";
export const TITLE = "feat(review): prepare publication";
export const WHY = "Review evidence stayed bound to one immutable head so every check could be audited later.";
export const WHAT_CHANGED = "Bind every test-plan item to its observed evidence at the current head.";
export const BEFORE = "Publication bodies showed raw audit identifiers that a reader had to decode.";
export const AFTER = "Publication bodies describe the change, its risk and its checks in plain prose.";
export const FIRST_ITEM = "Run the focused suite";
export const SECOND_ITEM = "Confirm the import map resolves";

/** The observed result of one passed test item. */
export function makeEvidence(overrides: Partial<TestEvidence> = {}): TestEvidence {
	return {
		label: "Focused suite",
		method: "ran the focused test suite",
		result: "All focused tests passed; exit 0.",
		executor: "Cipher",
		...overrides,
	};
}

/** The provenance of one decision. */
export function makeDecision(overrides: Partial<PublicationDecision> = {}): PublicationDecision {
	return {
		actor: "author",
		date: "2026-11-20",
		statement: "not applicable for this change",
		evidence: "the author's scope assessment in the change record",
		...overrides,
	};
}

/** One advisory finding awaiting the user's acceptance. */
export function makeAdvisoryFinding(overrides: Partial<PublicationFinding> = {}): PublicationFinding {
	return {
		id: "F1",
		summary: "The deprecated option stays reachable in the review path",
		severity: "ADVISORY",
		status: "OPEN",
		evidence: "candidate C1 leaves the deprecated option reachable",
		resolution: "Cipher — await the user's decision",
		...overrides,
	};
}

/** One authorized follow-up that is not already a deferred finding. */
export function makeDebt(overrides: Partial<PublicationDebt> = {}): PublicationDebt {
	return {
		target: "follow-up",
		actor: "user",
		date: "2026-11-20",
		statement: "authorized follow-up",
		evidence: "the user's instruction in the delivery conversation",
		destination: "docs/debt.md (DEBT-070)",
		...overrides,
	};
}

/** A creation-stage publication document without review evidence. */
export interface CreationDocument {
	readonly schemaVersion: number;
	readonly title: string;
	readonly why: string[];
	readonly whatChanged: string[];
	readonly beforeAfter: { readonly before: string; readonly after: string };
	readonly testPlan: readonly { readonly text: string; readonly status: string }[];
}

/** A review-stage publication document with optional `prNumber`. */
export interface ReviewDocument {
	readonly schemaVersion: number;
	readonly title: string;
	readonly why: string[];
	readonly whatChanged: string[];
	readonly beforeAfter: { readonly before: string; readonly after: string };
	readonly testPlan: readonly Record<string, unknown>[];
	readonly review: {
		readonly prNumber?: number;
		readonly headSha: string;
		readonly baseRef: string;
		readonly findings: readonly Record<string, unknown>[];
		readonly debt: readonly Record<string, unknown>[];
		readonly verdict?: { readonly kind: string; readonly basis: string };
	};
}

export function makeCreationDocument(): CreationDocument {
	return {
		schemaVersion: 2,
		title: TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PENDING" },
			{ text: SECOND_ITEM, status: "PENDING" },
		],
	};
}

export function makeCreationInput(): string {
	return JSON.stringify(makeCreationDocument());
}

/** A one-stage publication document with verified evidence and no `prNumber` yet. */
export function makeSingleStageDocument(
	overrides: { headSha?: string; baseRef?: string; title?: string } = {},
): ReviewDocument {
	return {
		schemaVersion: 2,
		title: overrides.title ?? TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PASSED", evidence: makeEvidence() },
			{ text: SECOND_ITEM, status: "NOT_APPLICABLE", decision: makeDecision() },
		],
		review: {
			headSha: overrides.headSha ?? HEAD_SHA,
			baseRef: overrides.baseRef ?? BASE_REF,
			findings: [],
			debt: [],
		},
	};
}

/** A review publication document carrying an assigned `prNumber` and passing verdict. */
export function makeReviewDocument(
	overrides: { prNumber?: number; headSha?: string; baseRef?: string } = {},
): ReviewDocument {
	return {
		schemaVersion: 2,
		title: TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PASSED", evidence: makeEvidence() },
			{ text: SECOND_ITEM, status: "NOT_APPLICABLE", decision: makeDecision() },
		],
		review: {
			prNumber: overrides.prNumber ?? 12,
			headSha: overrides.headSha ?? HEAD_SHA,
			baseRef: overrides.baseRef ?? BASE_REF,
			findings: [],
			debt: [],
			verdict: { kind: "PASS", basis: "Zero open findings; every required check is verified." },
		},
	};
}

export function makeReviewInput(): string {
	return JSON.stringify(makeReviewDocument());
}

export function makeCreationPublication(): Publication {
	return {
		schemaVersion: 2,
		title: TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PENDING" },
			{ text: SECOND_ITEM, status: "PENDING" },
		],
	};
}

export function makeSingleStagePublication(
	overrides: { headSha?: string; baseRef?: string; title?: string } = {},
): Publication {
	return {
		schemaVersion: 2,
		title: overrides.title ?? TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PASSED", evidence: makeEvidence() },
			{ text: SECOND_ITEM, status: "NOT_APPLICABLE", decision: makeDecision() },
		],
		review: {
			headSha: overrides.headSha ?? HEAD_SHA,
			baseRef: overrides.baseRef ?? BASE_REF,
			findings: [],
			debt: [],
		},
	};
}

export function makeReviewPublication(
	overrides: { prNumber?: number; headSha?: string; baseRef?: string } = {},
): Publication {
	return {
		schemaVersion: 2,
		title: TITLE,
		why: [WHY],
		whatChanged: [WHAT_CHANGED],
		beforeAfter: { before: BEFORE, after: AFTER },
		testPlan: [
			{ text: FIRST_ITEM, status: "PASSED", evidence: makeEvidence() },
			{ text: SECOND_ITEM, status: "NOT_APPLICABLE", decision: makeDecision() },
		],
		review: {
			prNumber: overrides.prNumber ?? 12,
			headSha: overrides.headSha ?? HEAD_SHA,
			baseRef: overrides.baseRef ?? BASE_REF,
			findings: [],
			debt: [],
			verdict: { kind: "PASS", basis: "Zero open findings; every required check is verified." },
		},
	};
}

/** Render one supplied publication record with doubled IO ports and return any refusal code. */
export function refusePublication(publication: Publication): string {
	const result = new RenderPublication(
		{ read: () => publication },
		{ write: () => undefined },
		{ render: renderPublication },
	).execute({ inputPath: "publication.json", bodyPath: "body.md" });
	return isPublicationError(result) ? result.code : "";
}
