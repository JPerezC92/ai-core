/** Define the canonical pull-request body format and check a generated body against it. */

import { debtEntries } from "#scripts/pr_content/domain/debt.ts";
import { publicationError } from "#scripts/pr_content/domain/records.ts";
import type {
	Publication,
	PublicationError,
	PublicationFinding,
	TestPlanItem,
} from "#scripts/pr_content/domain/records.ts";

/** The canonical section names of the generated body, in their canonical four-stage order. */
const CANONICAL_SECTIONS = [
	"Why",
	"What changed",
	"Before and after",
	"Breaking changes",
	"Change risk",
	"Test plan",
	"Review findings",
	"Open debt",
	"Action after merge",
	"Related issues",
] as const;

/** One canonical section name of the generated body. */
export type CanonicalSection = (typeof CANONICAL_SECTIONS)[number];

/** The sections every generated body carries. */
const REQUIRED_SECTIONS: readonly CanonicalSection[] = ["Why", "What changed", "Before and after", "Test plan"];

/** The verdict line the canonical body ends with. */
const VERDICT_LINE = /^\[(PASS|ADVISORY|BLOCK)\] — (.*)$/u;

const STATUS_PHRASES: readonly (readonly [PublicationFinding["status"], string])[] = [
	["OPEN", "open"],
	["IN PROGRESS", "in progress"],
	["FIXED", "resolved"],
	["DEFERRED", "deferred to technical debt"],
	["REJECTED", "not a defect"],
];

/**
 * Encode authored prose as literal Markdown text, not HTML or Markdown control.
 *
 * Dots, parentheses and other ordinary punctuation stay readable; HTML tags, Markdown
 * metacharacters and table pipes are escaped, and a leading heading marker is neutralized.
 */
export function escapeMarkdownText(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replace(/([\\`*_[\]|~])/gu, "\\$1")
		.replace(/^#/u, "\\#");
}

/** The canonical heading of one section. */
export function sectionHeading(name: CanonicalSection): string {
	return `## ${name}`;
}

/** The canonical section names the current record produces, in their canonical order. */
export function expectedSectionNames(publication: Publication): readonly CanonicalSection[] {
	const names: CanonicalSection[] = ["Why", "What changed", "Before and after"];
	if (publication.breakingChanges !== undefined) names.push("Breaking changes");
	if (publication.risk !== undefined) names.push("Change risk");
	names.push("Test plan");
	if (publication.review !== undefined && publication.review.findings.length > 0) names.push("Review findings");
	if (publication.review !== undefined && debtEntries(publication.review).length > 0) names.push("Open debt");
	if (publication.followUpActions !== undefined) names.push("Action after merge");
	if (publication.relatedIssues !== undefined) names.push("Related issues");
	return names;
}

/** The human severity label of one finding. */
function severityLabel(finding: PublicationFinding): string {
	if (finding.severity === "BLOCK") return "Critical";
	return finding.level === "low" ? "Low" : "Moderate";
}

/** The human outcome label of one finding status. */
function statusLabel(status: PublicationFinding["status"]): string {
	switch (status) {
		case "OPEN":
			return "Open";
		case "IN PROGRESS":
			return "In progress";
		case "FIXED":
			return "Resolved";
		case "DEFERRED":
			return "Deferred";
		case "REJECTED":
			return "Not a defect";
	}
}

/** The canonical content lines of the review-findings section. */
function findingsContent(publication: Publication): string[] {
	const review = publication.review;
	if (review === undefined || review.findings.length === 0) return [];
	const counts = new Map<PublicationFinding["status"], number>();
	for (const finding of review.findings) {
		counts.set(finding.status, (counts.get(finding.status) ?? 0) + 1);
	}
	const phrases = STATUS_PHRASES.flatMap(([status, phrase]) => {
		const count = counts.get(status) ?? 0;
		return count === 0 ? [] : [`**${count} ${phrase}**`];
	});
	const criticalOpen = review.findings.filter(
		(finding) => finding.severity === "BLOCK" && finding.status !== "FIXED" && finding.status !== "REJECTED",
	).length;
	const suffix = criticalOpen > 0 ? ` (${criticalOpen} critical open)` : "";
	const count = review.findings.length;
	const noun = count === 1 ? "issue" : "issues";
	return [
		`${count} ${noun} recorded in review: ${phrases.join(", ")}${suffix}.`,
		"",
		"| Issue | Severity | Status | Outcome |",
		"| --- | --- | --- | --- |",
		...review.findings.map(
			(finding) =>
				`| ${escapeMarkdownText(finding.summary)} | ${severityLabel(finding)} | ${statusLabel(finding.status)} | ${escapeMarkdownText(finding.resolution)} |`,
		),
	];
}

/** The prose bullet of one passed test item. */
function evidenceBullet(item: TestPlanItem): string {
	const evidence = item.evidence!;
	return `- **${escapeMarkdownText(evidence.label)}:** ${escapeMarkdownText(evidence.method)} — ${escapeMarkdownText(evidence.result)}`;
}

/** The canonical content lines of the test-plan section, including its folded check detail. */
function testPlanContent(publication: Publication): string[] {
	const boxes = publication.testPlan.map(
		(item) => `- [${item.status === "PASSED" ? "x" : " "}] ${escapeMarkdownText(item.text)}`,
	);
	const passed = publication.testPlan.filter((item) => item.status === "PASSED");
	if (passed.length === 0) return boxes;
	const checks = passed.length === 1 ? "1 check passed" : `${passed.length} checks passed`;
	return [
		...boxes,
		"",
		"<details>",
		`<summary>How it was checked (${checks})</summary>`,
		"",
		...passed.map(evidenceBullet),
		"",
		"</details>",
	];
}

/** The canonical content lines of the open-debt section. */
function debtContent(publication: Publication): string[] {
	const review = publication.review;
	if (review === undefined) return [];
	return debtEntries(review).map((entry) => {
		const statement = entry.statement.replace(/\.$/u, "");
		return `- ${escapeMarkdownText(statement)} — tracked in ${escapeMarkdownText(entry.destination)}, authorized by ${escapeMarkdownText(entry.actor)} on ${entry.date}.`;
	});
}

/** The canonical content lines of one section. */
export function sectionContent(publication: Publication, name: CanonicalSection): string[] {
	switch (name) {
		case "Why":
			return publication.why.flatMap((paragraph, index) => [
				...(index === 0 ? [] : [""]),
				escapeMarkdownText(paragraph),
			]);
		case "What changed":
			return publication.whatChanged.map((entry) => `- ${escapeMarkdownText(entry)}`);
		case "Before and after": {
			const contrast = publication.beforeAfter;
			const lines = [
				`**Before:** ${escapeMarkdownText(contrast.before)}`,
				"",
				`**After:** ${escapeMarkdownText(contrast.after)}`,
			];
			if (contrast.visualNote !== undefined) {
				lines.push("", `**Visual note:** ${escapeMarkdownText(contrast.visualNote)}`);
			}
			return lines;
		}
		case "Breaking changes": {
			const change = publication.breakingChanges;
			return change === undefined
				? []
				: [
						`- ${escapeMarkdownText(change.description)}`,
						`- Migration: ${escapeMarkdownText(change.migration)}`,
					];
		}
		case "Change risk": {
			const risk = publication.risk;
			if (risk === undefined) return [];
			const label = risk.level.charAt(0).toUpperCase() + risk.level.slice(1);
			return [`**${label}** — ${escapeMarkdownText(risk.summary)}`];
		}
		case "Test plan":
			return testPlanContent(publication);
		case "Review findings":
			return findingsContent(publication);
		case "Open debt":
			return debtContent(publication);
		case "Action after merge":
			return (publication.followUpActions ?? []).map((action) => `- ${escapeMarkdownText(action)}`);
		case "Related issues":
			return (publication.relatedIssues ?? []).map((issue) => `- ${escapeMarkdownText(issue)}`);
	}
}

/** Split unique canonical headings while retaining section content verbatim. */
function parseSections(body: string): Record<string, string> | undefined {
	const matches = [...body.matchAll(/^## ([^\r\n]+)(?:\r?\n|$)/gmu)];
	if (matches.length === 0 || matches[0]!.index !== 0) return undefined;
	const names = matches.map((match) => match[1]!);
	if (new Set(names).size !== names.length) return undefined;
	if (names.some((name) => !CANONICAL_SECTIONS.includes(name as CanonicalSection))) return undefined;
	const sorted = [...names].sort(
		(left, right) =>
			CANONICAL_SECTIONS.indexOf(left as CanonicalSection) -
			CANONICAL_SECTIONS.indexOf(right as CanonicalSection),
	);
	if (names.some((name, index) => name !== sorted[index])) return undefined;
	if (REQUIRED_SECTIONS.some((name) => !names.includes(name))) return undefined;

	const sections: Record<string, string> = {};
	for (const [index, match] of matches.entries()) {
		const start = match.index! + match[0].length;
		const end = index + 1 < matches.length ? matches[index + 1]!.index! : body.length;
		const content = body.slice(start, end);
		if (content.trim() === "") return undefined;
		sections[match[1]!] = content;
	}
	return sections;
}

/** The non-empty lines of one section. */
function sectionLines(content: string): string[] {
	return content
		.split(/\r\n|\n|\r/u)
		.map((line) => line.trim())
		.filter((line) => line !== "");
}

/** The non-empty lines of one canonical section content. */
function contentLines(lines: readonly string[]): string[] {
	return lines.map((line) => line.trim()).filter((line) => line !== "");
}

/** Report whether two line lists carry the same content. */
function sameLines(actual: readonly string[], expected: readonly string[]): boolean {
	return actual.length === expected.length && actual.every((line, index) => line === expected[index]);
}

/**
 * Check that a generated body is the canonical body of the current publication record.
 *
 * The check proves correspondence between the generated text and the current record; it never
 * compares the body with any earlier body, capture or published state.
 */
export function validateGeneratedBody(body: string, publication: Publication): PublicationError | undefined {
	const failure = publicationError("BODY_INVALID", "generated body must match the canonical body format");
	const trimmed = body.replace(/\n$/u, "");
	const lines = trimmed.split("\n");
	const verdictMatch = VERDICT_LINE.exec(lines[lines.length - 1] ?? "");
	const verdict = publication.review?.verdict;
	if (verdict === undefined) {
		if (verdictMatch !== null) return failure;
		if (lines.some((line) => VERDICT_LINE.test(line))) return failure;
	} else {
		if (verdictMatch === null) return failure;
		if (verdictMatch[1] !== verdict.kind || verdictMatch[2] !== escapeMarkdownText(verdict.basis)) return failure;
	}

	const content = verdictMatch === null ? trimmed : lines.slice(0, -1).join("\n");
	const sections = parseSections(content);
	if (sections === undefined) return failure;
	const names = expectedSectionNames(publication);
	if (Object.keys(sections).length !== names.length || names.some((name) => !(name in sections))) return failure;

	for (const name of names) {
		if (!sameLines(sectionLines(sections[name] ?? ""), contentLines(sectionContent(publication, name)))) {
			return failure;
		}
	}
	return undefined;
}
