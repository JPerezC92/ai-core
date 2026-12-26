/** The `## Log` entries of a feature record: close entries, identifiers and open prerequisites. */

import { decimalDigitsToAscii } from "#scripts/text/decimal_digits.ts";

const LOG_RE = /^- L1 — .+$/u;
const LOG_ENTRY_RE = /^- L(\p{Nd}+)/u;
const BLOCKED_LOG_RE = /^- L\p{Nd}+ .*\bBlocked: .+$/u;
const MAX_LOG_IDENTIFIER_DIGITS = 9;
const CLOSE_LOG_RE = /^- L\p{Nd}+ — Close: .+$/u;
const OBSOLESCENCE_RE = /\bobsolet\w*/iu;
const CANCELLATION_AUTHORIZATION_RE = /user[-\s]authori[sz]/iu;

export function hasCloseEntry(log: readonly string[]): boolean {
	return log.some((line) => CLOSE_LOG_RE.test(line));
}

export function closeEntryExplainsObsolescence(log: readonly string[]): boolean {
	return log.some((line) => CLOSE_LOG_RE.test(line) && OBSOLESCENCE_RE.test(line));
}

export function recordsCancellationAuthorization(log: readonly string[]): boolean {
	return CANCELLATION_AUTHORIZATION_RE.test(log.join("\n"));
}

export function hasFirstEntry(log: readonly string[]): boolean {
	return log.some((line) => LOG_RE.test(line));
}

/**
 * Whether the record's most recent Log entry names an open closure prerequisite.
 *
 * The exemption tracks the record's current state: a prerequisite recorded once and
 * later resolved stops suppressing the finding, because the finding asks for the
 * prerequisite that is open now.
 */
export function namesOpenClosurePrerequisite(logLines: readonly string[]): boolean {
	let latestIdentifier: bigint | null = null;
	let latestLine = "";
	for (const line of logLines) {
		const match = LOG_ENTRY_RE.exec(line);
		const digits = match?.[1];
		if (digits === undefined) continue;
		if (Array.from(digits).length > MAX_LOG_IDENTIFIER_DIGITS) continue;
		const identifier = BigInt(decimalDigitsToAscii(digits));
		if (latestIdentifier === null || identifier > latestIdentifier) {
			latestIdentifier = identifier;
			latestLine = line;
		}
	}
	return latestIdentifier !== null && BLOCKED_LOG_RE.test(latestLine);
}

export function logIdentifierFindings(log: readonly string[]): string[] {
	const findings: string[] = [];
	const logIdentifiers: bigint[] = [];
	for (const line of log) {
		const match = LOG_ENTRY_RE.exec(line);
		const digits = match?.[1];
		if (digits === undefined) continue;
		if (/[^\u0030-\u0039]/u.test(digits)) {
			findings.push(`Log entry identifier must use ASCII digits: ${line.trim()}`);
			continue;
		}
		if (Array.from(digits).length > MAX_LOG_IDENTIFIER_DIGITS) {
			findings.push(`Log entry identifier is not a valid L number: ${line.trim()}`);
			continue;
		}
		logIdentifiers.push(BigInt(decimalDigitsToAscii(digits)));
	}

	for (let index = 1; index < logIdentifiers.length; index += 1) {
		const previous = logIdentifiers[index - 1]!;
		const current = logIdentifiers[index]!;
		if (current <= previous) {
			findings.push(`Log entry identifiers must ascend strictly: L${current} follows L${previous}`);
			break;
		}
	}

	const counts = new Map<bigint, number>();
	for (const identifier of logIdentifiers) {
		counts.set(identifier, (counts.get(identifier) ?? 0) + 1);
	}
	for (const identifier of [...counts.keys()].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))) {
		if (counts.get(identifier)! > 1) {
			findings.push(`Log entry identifier must be unique: L${identifier} appears more than once`);
		}
	}

	if (logIdentifiers.length > 0 && logIdentifiers[0] !== 1n) {
		findings.push(`first Log entry must be L1: L${logIdentifiers[0]}`);
	}

	return findings;
}
