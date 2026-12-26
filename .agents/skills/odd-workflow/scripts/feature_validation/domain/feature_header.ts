/** The header region of a feature record: its fields, status, closure date and disposition. */

import { parseCalendarDate } from "#scripts/calendar/date.ts";
import {
	closeEntryExplainsObsolescence,
	recordsCancellationAuthorization,
} from "#scripts/feature_validation/domain/feature_log.ts";

const HEADER_RE = /^> \*\*(Status|Owner|Created):\*\* .+$/u;
const STATUS_RE = /^> \*\*Status:\*\* (active|closed)$/u;
const STATUS_CLOSED_RE = /^> \*\*Status:\*\* closed$/u;
const CLOSED_RE = /^> \*\*Closed:\*\* \S+/u;
const CLOSED_DATE_VALUE_RE = /^> \*\*Closed:\*\* (\d{4}-\d{2}-\d{2})$/u;
const CREATED_DATE_RE = /^> \*\*Created:\*\* (\d{4}-\d{2}-\d{2})$/u;

/**
 * The prospective date from which a closed record states its closure disposition.
 *
 * A record closed before it keeps the pre-disposition shape, so accepted history is never
 * rewritten to satisfy a rule it was not written against.
 */
export const DISPOSITION_EFFECTIVE_FROM = "2026-11-24";
const DISPOSITION_RE = /^> \*\*Disposition:\*\* (completed|cancelled|superseded)$/u;
const SUPERSEDED_BY_RE = /^> \*\*Superseded-by:\*\* \S/u;
/**
 * The record's header region: every line before the first second-level heading.
 *
 * Header metadata belongs here. A quotation inside Specs, Tasks or the Log is document body, so
 * it can never state the record's status, dates, disposition or replacement, and it can never
 * make the record retirement-eligible.
 */
export function headerRegion(lines: readonly string[]): string[] {
	const end = lines.findIndex((line) => line.startsWith("## "));
	return end < 0 ? [...lines] : lines.slice(0, end);
}

/**
 * Whether a prospective rule applies, by the record's declared creation date.
 *
 * A record with no readable creation date is in scope, so a new record cannot escape the rule by
 * omitting the field.
 */
export function createdOnOrAfter(lines: readonly string[], effectiveFrom: string): boolean {
	const header = headerRegion(lines);
	const created = header.map((line) => CREATED_DATE_RE.exec(line.trim())).filter((match) => match !== null);
	if (created.length !== 1) return true;
	return created[0]![1]! >= effectiveFrom;
}

export function isClosedRecord(header: readonly string[]): boolean {
	return header.some((line) => STATUS_CLOSED_RE.test(line));
}

export function headerFindings(header: readonly string[]): string[] {
	const findings: string[] = [];
	const headerFields = new Set<string>();
	for (const line of header) {
		const match = HEADER_RE.exec(line);
		if (match?.[1] !== undefined) headerFields.add(match[1]);
	}
	for (const field of ["Status", "Owner", "Created"]) {
		if (!headerFields.has(field)) findings.push(`header must include ${field}`);
	}
	if (header.some((line) => line.trim() === "> **Created:** date")) {
		findings.push("Created must be a real date, not the template placeholder");
	}
	const createdFields = header.filter((line) => line.trim().startsWith("> **Created:**")).length;
	if (createdFields !== 1) {
		findings.push(`header must include exactly one Created line; found ${createdFields}`);
	}

	const statusLines = header.filter((line) => line.trim().startsWith("> **Status:**"));
	if (statusLines.length !== 1) {
		findings.push("header must include exactly one Status line");
	} else if (!STATUS_RE.test(statusLines[0]!)) {
		// The status must be exactly `> **Status:** active|closed`. A trailing space or an
		// indented copy is not the status the closure rules read, so report it rather than
		// accepting a line that the closure gate would treat as not closed.
		findings.push("Status must be active or closed");
	}

	if (isClosedRecord(header) && !header.some((line) => CLOSED_RE.test(line.trim()))) {
		findings.push("closed feature needs a Closed date");
	}

	return findings;
}

/** A closed record's disposition findings, and whether it still claims its tasks were completed. */
export function readDisposition(header: readonly string[], log: readonly string[]) {
	const findings: string[] = [];
	const isClosed = isClosedRecord(header);
	const closedLine = header.map((line) => line.trim()).find((line) => line.startsWith("> **Closed:**"));
	const closedValue = CLOSED_DATE_VALUE_RE.exec(closedLine ?? "")?.[1];
	// A closed record whose closure date is absent or is not a real calendar date is treated as
	// in scope, so a shaped but impossible value such as `2026-02-31` cannot escape the
	// disposition obligation either.
	const dispositionApplies =
		isClosed &&
		(closedValue === undefined ||
			parseCalendarDate(closedValue) === null ||
			closedValue >= DISPOSITION_EFFECTIVE_FROM);
	const dispositionLines = header.map((line) => line.trim()).filter((line) => line.startsWith("> **Disposition:**"));
	let disposition: string | undefined;
	if (dispositionApplies) {
		if (dispositionLines.length !== 1) {
			findings.push("closed feature needs exactly one Disposition line: completed, cancelled or superseded");
		} else {
			const match = DISPOSITION_RE.exec(dispositionLines[0] ?? "");
			if (match === null) {
				findings.push("Disposition must be completed, cancelled or superseded");
			} else {
				disposition = match[1];
			}
		}
		if (disposition === "superseded") {
			const hasReplacement = header.some((line) => SUPERSEDED_BY_RE.test(line.trim()));
			const hasObsolescenceExplanation = closeEntryExplainsObsolescence(log);
			if (!hasReplacement && !hasObsolescenceExplanation) {
				findings.push(
					"superseded feature needs a Superseded-by delivery reference or a Close entry explaining why its requirements are obsolete",
				);
			}
		}
		if (disposition === "cancelled" && !recordsCancellationAuthorization(log)) {
			findings.push(
				"cancelled feature needs a Log entry recording explicit user authorization for the cancellation",
			);
		}
	}
	return { findings, claimsCompletion: disposition === undefined || disposition === "completed" };
}
