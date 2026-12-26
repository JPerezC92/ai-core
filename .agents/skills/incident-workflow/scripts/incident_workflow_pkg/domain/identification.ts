/** The identification a ticket or header declares, checked against the incident problem rows. */

import { ALLOW_EXACT, LIFECYCLE } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";

export const VERDICT = { pending: "pending", exact: "exact", structural: "structural", noMatch: "no_match" } as const;

export const VERDICTS = Object.values(VERDICT);

export interface TicketIdentification {
	readonly symptom_ids: string[];
	readonly known_problem_ids: string[];
	readonly identification_verdict: string;
}

export function checkIdentificationConsistency(
	verdict: string,
	citedProblemIds: readonly string[],
	registerRows: readonly Problem[],
): string[] {
	const cited = [...new Set(citedProblemIds)];
	const formatted = `[${cited.map((id) => `'${id}'`).join(", ")}]`;
	const violations: string[] = [];
	if (verdict === VERDICT.pending) return violations;
	if (verdict === VERDICT.noMatch) {
		if (cited.length) violations.push(`VERDICT-2: no_match must not cite a P-NNN (cited: ${formatted})`);
		return violations;
	}
	if (verdict !== VERDICT.exact && verdict !== VERDICT.structural) return violations;
	if (!cited.length) return [`VERDICT-3: ${verdict} requires a cited incident P-NNN`];
	const incident = registerRows.filter((row) => row.isIncident);
	for (const id of cited) {
		if (!incident.some((row) => row.id === id))
			violations.push(`VERDICT-4: cited ${id} is not an incident P-NNN row`);
	}
	const matched = incident.filter((row) => cited.includes(row.id));
	if (verdict === VERDICT.exact) {
		if (cited.length !== 1)
			violations.push(`VERDICT-5: exact requires exactly one cited P-NNN (cited: ${formatted})`);
		for (const row of matched) {
			if (row.lifecycle !== LIFECYCLE.active)
				violations.push(`VERDICT-6: exact requires an active P-NNN (${row.id} is ${row.lifecycle})`);
			if (row.allowExact !== ALLOW_EXACT.yes)
				violations.push(`VERDICT-7: exact requires allow_exact=yes (${row.id} is ${row.allowExact})`);
		}
	} else {
		if (cited.length !== 1)
			violations.push(`VERDICT-9: structural requires exactly one cited P-NNN (cited: ${formatted})`);
		for (const row of matched) {
			if (!row.isMatchable)
				violations.push(
					`VERDICT-8: structural requires candidate|active|mitigated (${row.id} is ${row.lifecycle})`,
				);
		}
	}
	return violations;
}
