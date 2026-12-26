/** What the header's timestamps say at a given instant: the SLA deadline and a concurrent session. */

import type { AnalysisHeader } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";

/** Share of the SLA window below which the remaining time is worth a warning. */
const SLA_WARNING_PROPORTION = 0.25;
/** An update younger than this is read as another session still at work. */
const CONCURRENT_SESSION_WINDOW_MS = 600_000;

/** Wall-clock reading of a local instant, so differences stay offset-independent. */
function wallClock(date: Date): Date {
	return new Date(
		Date.UTC(
			date.getFullYear(),
			date.getMonth(),
			date.getDate(),
			date.getHours(),
			date.getMinutes(),
			date.getSeconds(),
			date.getMilliseconds(),
		),
	);
}

function parseLocalTimestamp(value: string): Date | undefined {
	const text = value.trim();
	if (text.includes("<") || text.includes("Y")) return undefined;
	const match = /^(\d{4})-(\d{1,2})-(\d{1,2})T(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(text);
	if (!match) return undefined;
	const [year, month, day, hour, minute] = match.slice(1, 6).map(Number) as [number, number, number, number, number];
	const second = match[6] === undefined ? 0 : Number(match[6]);
	const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second, 0));
	if (
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day ||
		date.getUTCHours() !== hour ||
		date.getUTCMinutes() !== minute ||
		date.getUTCSeconds() !== second
	)
		return undefined;
	return date;
}

function parseOffsetTimestamp(value: string): number | undefined {
	const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
	if (!match || parseLocalTimestamp(match[1]!) === undefined) return undefined;
	if (Number(match[2] ?? "0") > 59 || Number(match[5] ?? "0") > 23 || Number(match[6] ?? "0") > 59) return undefined;
	const timestamp = Date.parse(value);
	return Number.isFinite(timestamp) ? timestamp : undefined;
}

/**
 * The SLA state a header declares.
 *
 * `unavailable` and `not_applicable` are honest representations of a deadline
 * the destination does not have or does not use; a parsed timestamp is a
 * confirmed deadline whose elapsed window a start and a supported basis may
 * measure.
 */
type SlaDeadline =
	| { readonly kind: "unfilled" }
	| { readonly kind: "unavailable" }
	| { readonly kind: "not_applicable" }
	| { readonly kind: "invalid"; readonly reason: string }
	| {
			readonly kind: "confirmed";
			readonly basis: TimeBasis;
			readonly due: number;
	  };

/**
 * The time model a deadline is expressed in.
 *
 * `absolute` deadlines carry their own offset, so they name one instant
 * everywhere. `local` deadlines name a wall-clock instant, which is compared in
 * wall-clock terms. Elapsed-time percentage monitoring requires absolute
 * timestamps because local timestamps cannot establish elapsed duration.
 */
type TimeBasis = "absolute" | "local";

const OFFSET_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

/** Read an instant and the basis it is expressed in. */
function readInstant(text: string): { readonly basis: TimeBasis; readonly instant: number } | undefined {
	if (OFFSET_TIMESTAMP.test(text)) {
		const instant = parseOffsetTimestamp(text);
		return instant === undefined ? undefined : { basis: "absolute", instant };
	}
	const local = parseLocalTimestamp(text);
	return local === undefined ? undefined : { basis: "local", instant: local.getTime() };
}

/** Read the deadline a header declares, without judging the window it implies. */
function readSlaDeadline(header: AnalysisHeader): SlaDeadline {
	const text = header.SLA_due.trim();
	if (text === "<evidenced deadline, unavailable, or not_applicable>") return { kind: "unfilled" };
	if (text === "unavailable") return { kind: "unavailable" };
	if (text === "not_applicable") return { kind: "not_applicable" };
	const due = readInstant(text);
	if (due === undefined)
		return {
			kind: "invalid",
			reason: "deadline must be a timestamp, unavailable, or not_applicable",
		};
	return { kind: "confirmed", basis: due.basis, due: due.instant };
}

/** The current instant expressed in the basis a deadline uses. */
function nowIn(basis: TimeBasis, now: Date): number {
	return basis === "absolute" ? now.getTime() : wallClock(now).getTime();
}

export function checkSlaClock(header: AnalysisHeader, now: Date): string | undefined {
	const deadline = readSlaDeadline(header);
	switch (deadline.kind) {
		case "unfilled":
		case "not_applicable":
			return undefined;
		case "unavailable":
			return "SLA-UNAVAILABLE: no authoritative deadline is available";
		case "invalid":
			return `SLA-INVALID: ${deadline.reason}`;
		case "confirmed":
			break;
	}
	const remaining = deadline.due - nowIn(deadline.basis, now);
	if (remaining <= 0) return "SLA-OVERDUE: confirmed deadline has passed";
	const startText = header.SLA_start?.trim();
	const start = startText ? readInstant(startText) : undefined;
	if (startText && start === undefined) return "SLA-INVALID: start is invalid";
	if (start && start.basis !== deadline.basis) return "SLA-INVALID: start and deadline must share one time basis";
	if (start && start.instant >= deadline.due) return "SLA-INVALID: start must precede deadline";
	if (start === undefined || deadline.basis !== "absolute" || header.SLA_basis !== "elapsed")
		return "SLA-UNAVAILABLE: percentage monitoring lacks an authoritative start and supported basis";
	const window = deadline.due - start.instant;
	const proportion = remaining / window;
	if (proportion >= SLA_WARNING_PROPORTION) return undefined;
	return `SLA-WARN: ${Math.max(remaining / 3_600_000, 0).toFixed(1)} hours remaining (${(proportion * 100).toFixed(0)}% of window left)`;
}

export function checkConcurrentSession(header: AnalysisHeader, now: Date): string | undefined {
	const updated = parseLocalTimestamp(header.Updated);
	if (updated === undefined) return undefined;
	const elapsed = wallClock(now).getTime() - updated.getTime();
	if (elapsed >= CONCURRENT_SESSION_WINDOW_MS) return undefined;
	return `CONCURRENT: another session updated ${Math.floor(elapsed / 60_000)} minutes ago (Updated: ${header.Updated})`;
}
