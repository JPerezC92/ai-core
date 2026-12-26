const CALENDAR_DATE_RE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * Parses a `YYYY-MM-DD` value to its UTC midnight, or `null` when it is not a real calendar date.
 *
 * A shaped but impossible value such as `2026-02-31` is not a readable date, so it must not be
 * treated as one: doing so would let a record escape a date-gated obligation.
 */
export function parseCalendarDate(value: string): number | null {
	if (!CALENDAR_DATE_RE.test(value)) return null;
	const year = Number(value.slice(0, 4));
	const month = Number(value.slice(5, 7));
	const day = Number(value.slice(8, 10));
	const time = Date.UTC(year, month - 1, day);
	const parsed = new Date(time);
	if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
		return null;
	}
	return time;
}
