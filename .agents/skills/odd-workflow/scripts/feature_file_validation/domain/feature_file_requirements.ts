/** The `## Requirements` entries of a feature file. */

import { decimalDigitsToAscii } from "#scripts/text/decimal_digits.ts";
import { quoteDiagnosticValue } from "#scripts/text/quoted_value.ts";
import { section } from "#scripts/feature_file_validation/domain/feature_file_section.ts";
import { FeatureRequirement } from "#scripts/feature_file_validation/domain/records.ts";

const REQUIREMENTS_HEADING = "## Requirements";
const COMPLETION_HEADING = "## Completion";
const MARKS = ["upstream", "upstream · local detail", "upstream · narrowed", "local", "local · conflicts"] as const;

const REQUIREMENT_RE = /^- \[(?<tick>[x ])\] R(?<number>\p{Nd}+) (?:`(?<mark>[^`]*)` )?— (?<wording>.+)$/u;
const STATE_FIELD_RE = /(?:\*\*|__)?[ \t]*State[ \t]*(?:\*\*|__)?[ \t]*:/u;

function requirementCandidates(lines: readonly string[]): string[] {
	return section(lines, REQUIREMENTS_HEADING).filter((line) => line.startsWith("- ["));
}

function requirementLines(lines: readonly string[]): string[] {
	return requirementCandidates(lines).filter((line) => REQUIREMENT_RE.test(line));
}

export function requirementsFindings(lines: readonly string[]): string[] {
	const count = lines.filter((line) => line.trim() === REQUIREMENTS_HEADING).length;
	if (count !== 1) {
		return [
			`feature-file-requirements: heading '${REQUIREMENTS_HEADING}' must appear exactly once; found ${count}`,
		];
	}
	if (requirementLines(lines).length === 0) {
		return ["feature-file-requirements: '## Requirements' needs at least one '- [ ] R<n> — <requirement>' line"];
	}
	return [];
}

export function entryFindings(lines: readonly string[]): string[] {
	return requirementCandidates(lines)
		.filter((line) => !REQUIREMENT_RE.test(line))
		.map(
			(line) =>
				"feature-file-requirement-entry: requirement line must match '- [x] R<n> — <requirement>' or '- [x] R<n> `<mark>` — <requirement>': " +
				line.trim(),
		);
}

function requirementNumbers(lines: readonly string[]): bigint[] {
	return requirementLines(lines).flatMap((line) => {
		const number = REQUIREMENT_RE.exec(line)?.groups?.number;
		return number === undefined ? [] : [BigInt(decimalDigitsToAscii(number))];
	});
}

export function numberingFindings(lines: readonly string[]): string[] {
	const numbers = requirementNumbers(lines);
	let expected = 1n;
	for (const number of numbers) {
		if (number !== expected) {
			return [
				`feature-file-requirement-numbering: requirement numbers must be consecutive from 1 with no gaps or duplicates; found [${numbers.join(", ")}]`,
			];
		}
		expected += 1n;
	}
	return [];
}

/**
 * The requirement entries the projection states.
 *
 * It takes the fence-aware projection, never raw text: a caller that passes raw lines would
 * silently count a fenced requirement, so the projection is computed here where it cannot be
 * mixed up with the raw document.
 */
export function readRequirements(lines: readonly string[]): FeatureRequirement[] {
	const requirements: FeatureRequirement[] = [];
	for (const line of requirementLines(lines)) {
		const groups = REQUIREMENT_RE.exec(line)?.groups;
		if (groups === undefined) continue;
		requirements.push(
			new FeatureRequirement(groups.number!, groups.mark ?? "", groups.wording!, groups.tick === "x"),
		);
	}
	return requirements;
}

export function markFindings(lines: readonly string[]): string[] {
	return readRequirements(lines)
		.filter((requirement) => requirement.mark !== "" && !MARKS.includes(requirement.mark as (typeof MARKS)[number]))
		.map(
			(requirement) =>
				`feature-file-requirement-mark: requirement ${requirement.number} carries an unknown mark ${quoteDiagnosticValue(requirement.mark)}; marks are 'upstream', 'upstream · local detail', 'upstream · narrowed', 'local' or 'local · conflicts'`,
		);
}

export function supersededFindings(lines: readonly string[]): string[] {
	const findings: string[] = [];
	if (lines.some((line) => line.trim() === COMPLETION_HEADING)) {
		findings.push(
			`feature-file-superseded-section: '${COMPLETION_HEADING}' is a superseded completion-sheet section; the feature file records its requirements instead`,
		);
	}
	for (const line of requirementCandidates(lines)) {
		if (STATE_FIELD_RE.test(line)) {
			findings.push(
				`feature-file-superseded-state: requirement line carries the superseded 'State:' field: ${line.trim()}`,
			);
		}
	}
	return findings;
}
