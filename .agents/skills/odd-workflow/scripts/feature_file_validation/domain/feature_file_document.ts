/** The rules of one feature file, applied in the order their findings are reported. */

import { readFenceStructure } from "#scripts/markdown/fences.ts";
import { splitLines, stripCode } from "#scripts/markdown/lines.ts";
import {
	entryFindings,
	markFindings,
	numberingFindings,
	readRequirements,
	requirementsFindings,
	supersededFindings,
} from "#scripts/feature_file_validation/domain/feature_file_requirements.ts";
import {
	deriveFeatureStatus,
	derivationFindings,
	STATUS_RE,
	statusFindings,
} from "#scripts/feature_file_validation/domain/feature_file_status.ts";
import { FeatureFileAssessment } from "#scripts/feature_file_validation/domain/records.ts";

const GUIDANCE_HEADING = "## Guidance";
const TITLE_RE = /^# (?<title>\S.*)$/u;
const PLACEHOLDER_RE = /<[^>]+>/u;

function titleIndex(lines: readonly string[]): number | null {
	for (let index = 0; index < lines.length; index += 1) {
		if (TITLE_RE.test(lines[index]!)) return index;
	}
	return null;
}

function titleFindings(lines: readonly string[]): string[] {
	if (titleIndex(lines) !== null) return [];
	return ["feature-file-title: the file must open with an H1 title line '# <feature name>'"];
}

function descriptionFindings(lines: readonly string[]): string[] {
	const title = titleIndex(lines);
	if (title === null) return [];
	const paragraph: string[] = [];
	for (const line of lines.slice(title + 1)) {
		if (line.startsWith("#") || STATUS_RE.test(line)) break;
		if (line.trim()) paragraph.push(line);
	}
	if (paragraph.length > 0) return [];
	return ["feature-file-description: the title needs one paragraph saying what the feature is"];
}

function placeholderFindings(unfencedLines: readonly string[]): string[] {
	return unfencedLines
		.filter((line) => PLACEHOLDER_RE.test(stripCode(line)))
		.map((line) => `feature-file-unfilled-placeholder: unfilled placeholder: ${line.trim()}`);
}

function fenceFindings(unclosed: readonly { line: number; marker: string; length: number }[]): string[] {
	return unclosed.map(
		(fence) =>
			`feature-file-unclosed-fence: unclosed code fence opened at line ${fence.line} with ${fence.length} ${fence.marker === "`" ? "backtick" : "tilde"} character(s); add the closing fence`,
	);
}

function guidanceFindings(lines: readonly string[]): string[] {
	if (!lines.some((line) => line.trim() === GUIDANCE_HEADING)) return [];
	return [
		`feature-file-template-guidance: '${GUIDANCE_HEADING}' is template-only; a real feature file carries no Guidance section`,
	];
}

function findings(text: string): string[] {
	// One structural view serves every rule below: fenced content is removed before any
	// heading, status, requirement, placeholder or guidance rule reads the document, so a
	// quoted example can never stand in for durable structure.
	const fenceStructure = readFenceStructure(splitLines(text));
	const lines = fenceStructure.unfencedLines;
	return [
		...fenceFindings(fenceStructure.unclosed),
		...titleFindings(lines),
		...descriptionFindings(lines),
		...statusFindings(lines),
		...requirementsFindings(lines),
		...entryFindings(lines),
		...numberingFindings(lines),
		...markFindings(lines),
		...derivationFindings(lines),
		...supersededFindings(lines),
		...placeholderFindings(lines),
		...guidanceFindings(lines),
	];
}

export function assessFeatureFile(text: string): FeatureFileAssessment {
	const lines = readFenceStructure(splitLines(text)).unfencedLines;
	return new FeatureFileAssessment(findings(text), deriveFeatureStatus(readRequirements(lines)));
}

export function validateFeatureFile(text: string): string[] {
	return findings(text);
}
