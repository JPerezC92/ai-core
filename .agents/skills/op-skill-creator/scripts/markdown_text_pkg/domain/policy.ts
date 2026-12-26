/** Rules over a validated Markdown text-integrity policy. */

import { CODE_POLICY } from "./models.ts";
import type { DomainError, EditorDriftFinding, EditorEntry, EditorOverride, Policy, Rule } from "./models.ts";

/** The canonical U+ form: uppercase hex, minimum four digits. */
export function canonicalHex(codepoint: number): string {
	return `U+${codepoint.toString(16).toUpperCase().padStart(4, "0")}`;
}

/** The lowercase hex Gremlins key, minimum four digits, no U+ prefix. */
export function canonicalGremlinsKey(codepoint: number): string {
	return codepoint.toString(16).padStart(4, "0");
}

/** The unique covering rule, or undefined when the scalar is allowed by default. */
export function classifyCodepoint(policy: Policy, codepoint: number): Rule | undefined {
	for (const rule of policy.rules) {
		for (const spec of rule.codepoints) if (spec.cp === codepoint) return rule;
		for (const spec of rule.ranges) if (spec.start <= codepoint && codepoint <= spec.end) return rule;
	}
	return undefined;
}

/** Compare only the representable projection; extra cloned defaults are drift. */
export function compareEditorProjection(
	policy: Policy,
	actual: Readonly<Record<string, EditorEntry>>,
	path: string,
): EditorDriftFinding | undefined {
	const expected = new Map(policy.editorProjection.overrides.map((item) => [item.gremlinsKey, item]));
	const missing: string[] = [];
	const mismatched: string[] = [];
	const extra: string[] = [];

	for (const [key, override] of expected) {
		if (!Object.hasOwn(actual, key)) {
			missing.push(key);
			continue;
		}
		if (!overrideMatches(actual[key]!, override)) mismatched.push(key);
	}
	for (const key of Object.keys(actual)) if (!expected.has(key)) extra.push(key);

	if (missing.length === 0 && extra.length === 0 && mismatched.length === 0) return undefined;
	const sort = (values: string[]) => values.sort();
	return {
		kind: "editor-drift",
		path: path.replaceAll("\\", "/"),
		missing: sort(missing),
		extra: sort(extra),
		mismatched: sort(mismatched),
	};
}

function overrideMatches(entry: EditorEntry, override: EditorOverride): boolean {
	return entry.level === override.severity && entry.description === override.description;
}

/** The first pair of rules whose coverage overlaps, so no scalar is classified twice. */
export function firstOverlap(intervals: Array<[number, number, string]>): DomainError | undefined {
	const ordered = [...intervals].sort(
		(a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0),
	);
	for (let index = 0; index < ordered.length - 1; index++) {
		const [, endA, idA] = ordered[index]!;
		const [startB, , idB] = ordered[index + 1]!;
		if (endA >= startB) {
			return { code: CODE_POLICY, message: `overlapping coverage between ${idA} and ${idB}` };
		}
	}
	return undefined;
}
