/** The rules of one feature record, applied in the order their findings are reported. */

import { misplacedDelimiter, readFenceStructure } from "#scripts/markdown/fences.ts";
import { splitLines, stripCode } from "#scripts/markdown/lines.ts";
import { quoteDiagnosticValue } from "#scripts/text/quoted_value.ts";
import {
	createdOnOrAfter,
	headerFindings,
	headerRegion,
	isClosedRecord,
	readDisposition,
} from "#scripts/feature_validation/domain/feature_header.ts";
import {
	hasCloseEntry,
	hasFirstEntry,
	logIdentifierFindings,
	namesOpenClosurePrerequisite,
} from "#scripts/feature_validation/domain/feature_log.ts";
import { everyTaskIsDone, specFindings, taskFindings } from "#scripts/feature_validation/domain/feature_tasks.ts";

const REQUIRED_HEADINGS = ["## Specs", "## Tasks", "## Log"] as const;

/**
 * The date the completed-but-active rule took effect.
 *
 * The rule is prospective: it applies to records created on or after this date and
 * never retroactively. A record created earlier is historical, so its status and Log
 * are left exactly as written rather than rewritten to satisfy a later convention.
 */
export const CLOSURE_CONSISTENCY_EFFECTIVE_FROM = "2026-11-14";
const PLACEHOLDER_RE = /<[^>]+>/u;

function section(lines: readonly string[], heading: string): string[] {
	const start = lines.findIndex((line) => line.trim() === heading);
	if (start < 0) return [];
	let end = lines.length;
	const logBody = heading === "## Log";
	for (let index = start + 1; index < lines.length; index += 1) {
		const candidate = lines[index]!;
		if (logBody) {
			const trimmed = candidate.trim();
			if (trimmed !== heading && REQUIRED_HEADINGS.some((required) => required === trimmed)) {
				end = index;
				break;
			}
			continue;
		}
		if (candidate.startsWith("## ")) {
			end = index;
			break;
		}
	}
	return lines.slice(start + 1, end);
}

/**
 * Whether the completed-but-active rule applies to a record.
 *
 * The rule is prospective, so a record created before the effective date is exempt
 * and its history is never rewritten. A record that declares no readable creation
 * date is treated as in scope, so a new record cannot escape the rule by omitting
 * the field.
 */
function closureConsistencyApplies(lines: readonly string[]): boolean {
	return createdOnOrAfter(lines, CLOSURE_CONSISTENCY_EFFECTIVE_FROM);
}

/**
 * The date from which a fence delimiter must start at column zero.
 *
 * The ODD record format is controlled: verbatim content is a fenced block opened at column zero
 * with a delimiter longer than any run inside it. Records created before this date use indented
 * and quoted fences in historical quotations, so they are read as text and never rewritten.
 */
export const FENCE_CONTRACT_EFFECTIVE_FROM = "2026-11-25";

export function validateFeature(text: string): string[] {
	const findings: string[] = [];
	const rawLines = splitLines(text);
	// One structural view serves every rule below: the unfenced projection is the document with
	// fenced lines removed, so a quoted example can never stand in for record structure — not a
	// heading or section boundary, not header metadata, not a Specs, Tasks or Log entry, not a
	// Close entry, an identifier, a cancellation authorization or a placeholder.
	const fenceStructure = readFenceStructure(rawLines);
	const lines = fenceStructure.unfencedLines;
	const log = section(lines, "## Log");
	// Header metadata is read only from the record's own header region.
	const header = headerRegion(lines);

	for (const fence of fenceStructure.unclosed) {
		findings.push(
			`unclosed Markdown code fence opened at line ${fence.line} with ${fence.length} ${fence.marker === "`" ? "backtick" : "tilde"} character(s); add the closing fence`,
		);
	}

	// The authoring contract places a delimiter at column zero. Reporting a misplaced one keeps
	// this reader small: the contract removes the ambiguity instead of the reader resolving it.
	// Only lines the reader treated as delimiters are checked, so content stays opaque.
	if (createdOnOrAfter(lines, FENCE_CONTRACT_EFFECTIVE_FROM)) {
		for (const lineNumber of fenceStructure.delimiterLines) {
			const line = rawLines[lineNumber - 1] ?? "";
			if (misplacedDelimiter(line)) findings.push(`fence delimiter must start at column 0: ${line.trim()}`);
		}
	}

	const headings = lines.filter((line) => line.startsWith("## ")).map((line) => line.trim());
	for (const heading of REQUIRED_HEADINGS) {
		const count = headings.filter((candidate) => candidate === heading).length;
		if (count !== 1) {
			findings.push(`heading ${quoteDiagnosticValue(heading)} must appear exactly once; found ${count}`);
		}
	}

	if (!lines.some((line) => line.startsWith("# ") && line.trim() !== "# Feature name")) {
		findings.push("title must not be the template placeholder");
	}

	findings.push(...headerFindings(header));
	const isClosed = isClosedRecord(header);
	const disposition = readDisposition(header, log);
	findings.push(...disposition.findings);

	const closeEntry = hasCloseEntry(log);
	if (isClosed && !closeEntry) {
		findings.push("closed feature needs a Log 'Close:' entry");
	}
	if (!isClosed && closeEntry) {
		findings.push("active feature has a Log 'Close:' entry; set Status: closed");
	}

	const tasks = section(lines, "## Tasks");
	findings.push(...specFindings(section(lines, "## Specs")));
	findings.push(...taskFindings(tasks, isClosed && disposition.claimsCompletion));

	if (!hasFirstEntry(log)) findings.push("Log needs an L1 entry");

	if (closureConsistencyApplies(lines) && !isClosed && everyTaskIsDone(tasks) && !namesOpenClosurePrerequisite(log)) {
		findings.push(
			"active record has every task done: close the record or record the open closure prerequisite as a Log entry",
		);
	}

	findings.push(...logIdentifierFindings(log));

	for (const line of lines) {
		if (PLACEHOLDER_RE.test(stripCode(line))) {
			findings.push(`unfilled placeholder: ${line.trim()}`);
		}
	}

	return findings;
}
