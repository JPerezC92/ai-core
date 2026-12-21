/** Deferred debt entries and the register references their destinations name. */

import type { PublicationDebt, ReviewRecord } from "#scripts/pr_content/domain/records.ts";

/** The register file and debt identifiers one destination cites. */
export interface DebtRegisterReference {
	readonly path: string;
	readonly ids: readonly string[];
}

const DEBT_ID = /\bDEBT-[0-9]+\b/gu;
const REGISTER_PATH = /(?:^|[\s(])([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*\.md)(?=$|[\s),;])/u;

function isSafeRegisterPath(path: string): boolean {
	if (path.startsWith("/")) return false;
	return !path.split("/").some((segment) => segment === "" || segment === "." || segment === "..");
}

const DEBT_ENTRY_LINE_PATTERNS: readonly RegExp[] = [
	/^\s*(?:#{1,6}\s+|[-*+]\s+|\|\s*)[*_`]*\s*(DEBT-[0-9]+)\b/u,
	/^\s*(?:[-*+]\s+)?[*_`]*\s*(?:id|debt id|identifier)\s*[*_`]*\s*[:—–-]\s*[*_`\s]*(DEBT-[0-9]+)\b/iu,
	/^\s*[*_`]*(DEBT-[0-9]+)[*_`]*\s*(?::|—|–|\|)/u,
];

/**
 * The debt identifiers declared as entry lines in one register file.
 *
 * Only headings, list items, table rows, labeled ID fields and bare entry prefixes count;
 * the register's next-ID allocation counter and prose cross-references are not entries.
 */
export function declaredDebtIds(register: string): ReadonlySet<string> {
	const declared = new Set<string>();
	for (const line of register.split("\n")) {
		for (const pattern of DEBT_ENTRY_LINE_PATTERNS) {
			const match = pattern.exec(line);
			if (match?.[1] !== undefined) declared.add(match[1]);
		}
	}
	return declared;
}

/**
 * Extract the register path and DEBT identifiers named by one destination.
 *
 * A destination without a committed root-relative register path or a DEBT identifier is not
 * verifiable against version control, so it is rejected rather than guessed.
 */
export function parseDebtDestination(destination: string): DebtRegisterReference | undefined {
	const pathMatch = REGISTER_PATH.exec(destination);
	const ids = [...new Set(destination.match(DEBT_ID) ?? [])];
	if (pathMatch === null || ids.length === 0) return undefined;
	const path = pathMatch[1]!;
	if (!isSafeRegisterPath(path)) return undefined;
	return { path, ids };
}

/** The authorized follow-ups of one review, deferred findings first. */
export function debtEntries(review: ReviewRecord): readonly PublicationDebt[] {
	const deferred = review.findings.flatMap((finding) =>
		finding.deferral === undefined
			? []
			: [
					{
						target: finding.id,
						actor: finding.deferral.actor,
						date: finding.deferral.date,
						statement: finding.deferral.statement,
						evidence: finding.deferral.evidence,
						destination: finding.deferral.destination!,
					},
				],
	);
	return [...deferred, ...review.debt];
}
