/** The working-analysis state header: its record and the checks that read it alone. */

import { VERDICTS } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import { STEP_NAMES } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

export interface AnalysisHeader {
	readonly Phase: string;
	readonly SLA_due: string;
	readonly SLA_start?: string;
	readonly SLA_basis?: string;
	readonly Updated: string;
	readonly Hypotheses_outstanding: string;
	readonly Query_budget: string;
	readonly Identification_verdict: string;
	readonly Same_query_reruns: string;
}

/** A decoded document, or why it could not be decoded. */
export type ParsedRecord<T> = { readonly value: T } | { readonly error: string };

const HYPOTHESIS_LIMIT = 3;
const RERUN_LIMIT = 2;

export function checkPhase(header: AnalysisHeader): string[] {
	const value = header.Phase.trim();
	return STEP_NAMES.some((name) => name === value)
		? []
		: [`PHASE-ERROR: Phase value '${value}' not in allowed set (${STEP_NAMES.join(", ")})`];
}

export function checkIdentificationVerdict(header: AnalysisHeader): string[] {
	const value = header.Identification_verdict.trim();
	return VERDICTS.some((verdict) => verdict === value)
		? []
		: [
				`VERDICT-1: identification_verdict value '${value}' not in allowed set (${[...VERDICTS].sort().join(", ")})`,
			];
}

/**
 * The unknown-consumption disclosures a header carries.
 *
 * An unknown total is not a violation — no value is invented — but it is a
 * condition the affected execution must stop on, so it is reported rather than
 * passed over in silence.
 */
export function checkUnknownConsumption(header: AnalysisHeader): string[] {
	const disclosures: string[] = [];
	for (const [field, value] of [
		["Query-budget", header.Query_budget],
		["Hypotheses-outstanding", header.Hypotheses_outstanding],
		["Same-query-reruns", header.Same_query_reruns],
	] as const) {
		if (value.trim().startsWith("?")) {
			disclosures.push(
				`UNKNOWN-CONSUMPTION: ${field} records unknown historical consumption (${value.trim()}); affected further execution stops until the applicable control is established`,
			);
		}
	}
	return disclosures;
}

export function checkKillSwitches(header: AnalysisHeader): string[] {
	const violations: string[] = [];
	const checks = [
		{
			field: "Hypotheses-outstanding",
			value: header.Hypotheses_outstanding,
			code: "KILL-1",
			limit: HYPOTHESIS_LIMIT,
			label: "hypothesis cap exceeded",
		},
		{
			field: "Query-budget",
			value: header.Query_budget,
			code: "KILL-2",
			limit: null,
			label: "query budget exhausted",
		},
		{
			field: "Same-query-reruns",
			value: header.Same_query_reruns,
			code: "KILL-3",
			limit: RERUN_LIMIT,
			label: "re-run cap exceeded",
		},
	];
	for (const check of checks) {
		const match = /^(\d+|\?)\/(\d+)$/.exec(check.value.trim());
		if (match === null) {
			violations.push(
				`${check.code}: cannot parse ${check.field} — Expected N/M or ?/M fraction, got: '${check.value}'`,
			);
			continue;
		}
		// `?` is unknown consumption: no invented total, and no cap check the
		// unknown value cannot satisfy. The affected execution stops instead.
		if (match[1] === "?") continue;
		const numerator = BigInt(match[1]!);
		const denominator = check.limit === null ? BigInt(match[2]!) : BigInt(check.limit);
		if (numerator > denominator) violations.push(`${check.code}: ${check.label} (${numerator} > ${denominator})`);
	}
	return violations;
}
