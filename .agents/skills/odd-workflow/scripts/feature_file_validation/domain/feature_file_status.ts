/** The declared status of a feature file and the status its ticks derive. */

import { quoteDiagnosticValue } from "#scripts/text/quoted_value.ts";
import { readRequirements } from "#scripts/feature_file_validation/domain/feature_file_requirements.ts";
import type { FeatureRequirement, FeatureStatus } from "#scripts/feature_file_validation/domain/records.ts";

const ACHIEVED: FeatureStatus = "achieved";
const PARTIAL: FeatureStatus = "partial";
const NOT_STARTED: FeatureStatus = "not started";
const STATUSES: readonly FeatureStatus[] = [ACHIEVED, PARTIAL, NOT_STARTED];
export const STATUS_RE = /^\*\*Status:\*\*[ \t]*(?<value>.*)$/u;

function statusValues(lines: readonly string[]): string[] {
	const values: string[] = [];
	for (const line of lines) {
		const value = STATUS_RE.exec(line)?.groups?.value;
		if (value !== undefined) values.push(value.trim());
	}
	return values;
}

export function statusFindings(lines: readonly string[]): string[] {
	const values = statusValues(lines);
	if (values.length === 0) {
		return [
			"feature-file-status: the file must carry exactly one '**Status:** achieved|partial|not started' line; found none",
		];
	}
	if (values.length > 1) {
		return [`feature-file-status: the file must carry exactly one status line; found ${values.length}`];
	}
	const value = values[0]!;
	if (!STATUSES.includes(value as FeatureStatus)) {
		return [
			`feature-file-status: status must be one of 'achieved', 'partial' or 'not started'; found ${quoteDiagnosticValue(value)}`,
		];
	}
	return [];
}

export function deriveFeatureStatus(requirements: readonly FeatureRequirement[]): FeatureStatus | null {
	if (requirements.length === 0) return null;
	const ticked = requirements.filter((requirement) => requirement.ticked).length;
	if (ticked === requirements.length) return ACHIEVED;
	if (ticked > 0) return PARTIAL;
	return NOT_STARTED;
}

export function derivationFindings(lines: readonly string[]): string[] {
	const values = statusValues(lines);
	if (values.length !== 1 || !STATUSES.includes(values[0] as FeatureStatus)) return [];
	const derived = deriveFeatureStatus(readRequirements(lines));
	if (derived === null || derived === values[0]) return [];
	return [
		`feature-file-status-derivation: declared status ${quoteDiagnosticValue(values[0]!)} does not match the status derived from the ticks ${quoteDiagnosticValue(derived)}`,
	];
}
