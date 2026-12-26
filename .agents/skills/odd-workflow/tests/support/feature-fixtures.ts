/** Shared test data for the feature-document validator: documents and a fake source port. */

import { mock } from "vitest-mock-extended";
import { ValidateFeatures } from "#scripts/feature_validation/application/validate_features.ts";
import type { FeatureSource } from "#scripts/feature_validation/domain/ports.ts";
import { InvalidFeatureError, ValidFeature } from "#scripts/feature_validation/domain/records.ts";
import type { FeatureValidationResult } from "#scripts/feature_validation/domain/records.ts";

/** A feature document that satisfies every anatomy rule. */
export function makeFeature(title = "Sample feature"): string {
	return [
		`# ${title}`,
		"",
		"> **Status:** active",
		"> **Owner:** Cipher (Lead Orchestrator)",
		"> **Created:** 2026-10-23",
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Tasks",
		"",
		"- T1 | S1 | route | open | commit: pending",
		"",
		"## Log",
		"",
		"- L1 — original request",
		"",
	].join("\n");
}

/**
 * A feature document carrying an unknown apostrophe-bearing heading and a
 * duplicated required heading.
 */
export function makeFeatureWithApostropheHeading(): string {
	return [
		"# Sample feature",
		"",
		"> **Status:** active",
		"> **Owner:** Cipher (Lead Orchestrator)",
		"> **Created:** 2026-10-23",
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Owner's notes",
		"",
		"- A heading value carrying an apostrophe.",
		"",
		"## Tasks",
		"",
		"- T1 | S1 | route | open | commit: pending",
		"",
		"## Tasks",
		"",
		"- T2 | S1 | route | open | commit: pending",
		"",
		"## Log",
		"",
		"- L1 — original request",
		"",
	].join("\n");
}

/** The candidate references of a fixture and the documents behind them. */
export type FeatureFixture = {
	readonly references: string[];
	readonly documents: Map<string, string>;
};

/** A directory holding a template and two documents. */
export function featureDirectoryFixture(): FeatureFixture {
	return {
		references: ["features/z.md", "features/_template.md", "features/a.md"],
		documents: new Map([
			["features/a.md", makeFeature()],
			["features/z.md", makeFeature()],
		]),
	};
}

/** A single document whose required heading appears twice. */
export function featureDuplicatedHeadingFixture(): FeatureFixture {
	return {
		references: ["features/a.md"],
		documents: new Map([["features/a.md", makeFeatureWithApostropheHeading()]]),
	};
}

/** A target with no candidate documents. */
export function featureEmptyFixture(): FeatureFixture {
	return { references: [], documents: new Map() };
}

/** A directory holding only the template. */
export function featureTemplateOnlyFixture(): FeatureFixture {
	return { references: ["features/_template.md"], documents: new Map() };
}

/** A single document with the given title. */
export function featureSingleFixture(title = "Sample feature"): FeatureFixture {
	return {
		references: ["features/a.md"],
		documents: new Map([["features/a.md", makeFeature(title)]]),
	};
}

/** Two documents whose case-sensitive order differs from their case-insensitive order. */
export function featureCaseOrderFixture(): FeatureFixture {
	return {
		references: ["features/B.md", "features/a.md"],
		documents: new Map([
			["features/B.md", makeFeature()],
			["features/a.md", makeFeature()],
		]),
	};
}

/** Two documents where reading the later one fails. */
export function featureFailingFixture(): FeatureFixture {
	return {
		references: ["features/z.md", "features/a.md"],
		documents: new Map([["features/a.md", makeFeature()]]),
	};
}

/** The reference whose read fails when a source carries a read failure. */
const FAILING_REFERENCE = "features/z.md";

/** A mocked feature source over in-memory documents. */
export function makeFeatureSource(references: string[], documents: Map<string, string>, readFailure?: Error) {
	const source = mock<FeatureSource>();
	source.segments.mockImplementation((reference) => reference.split("/").filter(Boolean));
	source.discover.mockImplementation(() => [...references]);
	source.read.mockImplementation((reference) => {
		if (reference === FAILING_REFERENCE && readFailure) throw readFailure;
		const document = documents.get(reference);
		if (document === undefined) throw new Error(`missing fixture: ${reference}`);
		return document;
	});
	return source;
}

/** The references a mocked source was asked to read, in order. */
export function readsOf(source: { read: { mock: { calls: string[][] } } }): string[] {
	return source.read.mock.calls.map(([reference]) => reference!);
}

/**
 * A feature document whose every task row is `done` while its status stays `active`.
 *
 * With `blocked`, one Log entry names the open closure prerequisite, which is the
 * documented escape from the completed-but-active finding.
 */
export function makeCompletedFeature(
	options: {
		readonly blocked?: boolean;
		readonly laterEntry?: boolean;
		readonly status?: "active" | "closed";
		readonly created?: string;
		readonly verbatimLogHeadings?: boolean;
		readonly firstFailure?: "recorded" | "not-applicable" | "absent";
	} = {},
): string {
	const status = options.status ?? "active";
	const created = options.created ?? "2026-11-14";
	const logEntries =
		options.verbatimLogHeadings === true
			? [
					'- L1 — Original request, verbatim: "# AICore — Implement All Required Improvements in ONE Pull Request',
					"",
					"## Authorization",
					"",
					'Do not merge."',
				]
			: ["- L1 — original request"];
	let next = 2;
	const push = (text: string): void => {
		logEntries.push(`- L${next} — ${text}`);
		next += 1;
	};
	if (options.blocked === true) {
		push("2026-11-14 — Blocked: the required end-to-end check is outstanding");
	}
	if (options.laterEntry === true) {
		push("2026-11-15 — the prerequisite recorded earlier was resolved");
	}
	if (status === "closed") {
		const firstFailure = options.firstFailure ?? "recorded";
		if (firstFailure === "recorded") push("2026-11-19 — First failure: the focused case reproduced the defect");
		if (firstFailure === "not-applicable")
			push("2026-11-19 — No applicable executable failure: this change is prose only");
		push("Close: delivered");
	}
	const header = [`> **Status:** ${status}`, "> **Owner:** Cipher (Lead Orchestrator)", `> **Created:** ${created}`];
	if (status === "closed") header.push("> **Closed:** 2026-11-01");
	return [
		"# Sample feature",
		"",
		...header,
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Tasks",
		"",
		"- T1 | S1 | route | done | commit: abc1234",
		"- T2 | S1 | route | done | commit: abc1234",
		"",
		"## Log",
		"",
		...logEntries,
		"",
	].join("\n");
}

/**
 * A feature document whose Log holds exactly the supplied lines.
 *
 * The record is created before every date-gated rule took effect and, when closed, carries
 * the closure shape that rule set expects for such a record, so the only finding a case can
 * produce is the one under test.
 */
export function makeFeatureWithLog(options: {
	readonly status?: "active" | "closed";
	readonly taskStatus?: "open" | "done";
	readonly log: readonly string[];
	readonly specsBeforeLog?: readonly string[];
	readonly created?: string;
}): string {
	const status = options.status ?? "active";
	const taskStatus = options.taskStatus ?? (status === "closed" ? "done" : "open");
	const commit = taskStatus === "done" ? "abc1234" : "pending";
	const header = [
		"> **Status:** " + status,
		"> **Owner:** Cipher (Lead Orchestrator)",
		`> **Created:** ${options.created ?? "2026-11-14"}`,
	];
	if (status === "closed") header.push("> **Closed:** 2026-11-01");
	return [
		"# Sample feature",
		"",
		...header,
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		...(options.specsBeforeLog ?? []),
		"## Tasks",
		"",
		`- T1 | S1 | route | ${taskStatus} | commit: ${commit}`,
		"",
		"## Log",
		"",
		...options.log,
		"",
	].join("\n");
}

/** A closed feature document that still carries an unfinished task. */ export function makeClosedFeatureWithUnfinishedTask(): string {
	return [
		"# Sample feature",
		"",
		"> **Status:** closed",
		"> **Owner:** Cipher (Lead Orchestrator)",
		"> **Created:** 2026-10-23",
		"> **Closed:** 2026-11-01",
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Tasks",
		"",
		"- T1 | S1 | route | open | commit: pending",
		"",
		"## Log",
		"",
		"- L1 — original request",
		"- L2 — Close: delivered",
		"",
	].join("\n");
}

export interface ClosedRecordOptions {
	readonly closed: string;
	readonly disposition?: string;
	readonly supersededBy?: string;
	readonly taskStatus?: "done" | "in progress";
	readonly authorization?: string;
}

/** A minimal closed record, parameterised only by the closure-disposition inputs under test. */
export function makeClosedRecord(options: ClosedRecordOptions): string {
	const header = ["> **Status:** closed", `> **Closed:** ${options.closed}`];
	if (options.disposition !== undefined) header.push(`> **Disposition:** ${options.disposition}`);
	if (options.supersededBy !== undefined) header.push(`> **Superseded-by:** ${options.supersededBy}`);
	header.push("> **Owner:** Cipher (Lead Orchestrator)", "> **Created:** 2026-10-01");
	const task =
		options.taskStatus === "done"
			? "- T1 | S1 | route | done | commit: 0123456"
			: "- T1 | S1 | route | in progress | commit: pending";
	const authorization = options.authorization ?? "No authorization recorded.";
	return [
		"# Sample feature",
		"",
		...header,
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Tasks",
		"",
		task,
		"",
		"## Log",
		"",
		"- L1 — original request",
		`- L2 — Close: ${options.closed} — ${authorization}`,
		"",
	].join("\n");
}

/** A minimal active record whose second Log entry carries the supplied identifier. */
export function makeRecordWithIdentifier(identifier: string): string {
	return [
		"# Sample feature",
		"",
		"> **Status:** active",
		"> **Owner:** Cipher (Lead Orchestrator)",
		"> **Created:** 2026-10-01",
		"",
		"## Specs",
		"",
		"- S1 — A requirement.",
		"",
		"## Tasks",
		"",
		"- T1 | S1 | route | open | commit: pending",
		"",
		"## Log",
		"",
		"- L1 — original request",
		`- L${identifier} — a later entry`,
		"",
	].join("\n");
}

/** Records created on or after this date fall under the closure-evidence rules. */
export const CLOSURE_EVIDENCE_EFFECTIVE_FROM = "2026-11-19";

/** The calendar day before an ISO date, for the last record a dated rule must leave alone. */
export function dayBefore(isoDate: string): string {
	const time = Date.UTC(Number(isoDate.slice(0, 4)), Number(isoDate.slice(5, 7)) - 1, Number(isoDate.slice(8, 10)));
	return new Date(time - 86_400_000).toISOString().slice(0, 10);
}

const SINGLE_REFERENCE = "features/a.md";

/** Every result `ValidateFeatures` reports for a directory holding one document. */
export function resultsFor(text: string): FeatureValidationResult[] {
	const source = makeFeatureSource([SINGLE_REFERENCE], new Map([[SINGLE_REFERENCE, text]]));
	return [...new ValidateFeatures(source, { caseSensitive: true }).execute("features")];
}

/** The findings `ValidateFeatures` reports for one document. */
export function findingsFor(text: string): readonly string[] {
	const [result] = resultsFor(text);
	if (result instanceof InvalidFeatureError) return result.findings;
	if (result instanceof ValidFeature) return [];
	throw new Error(`unexpected feature validation result: ${result?.constructor.name ?? "no result"}`);
}
