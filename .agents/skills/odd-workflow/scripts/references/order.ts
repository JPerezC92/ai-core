/** Selection, ordering and template recognition of document references. */

const TEMPLATE_NAME = "_template.md";
const MARKDOWN_EXTENSION = ".md";

/** The comparison policy that decides whether path parts compare case-sensitively. */
export type PathComparisonPolicy = {
	readonly caseSensitive: boolean;
};

function comparePathPart(left: string, right: string, policy: PathComparisonPolicy): number {
	const leftKey = policy.caseSensitive ? left : left.toLowerCase();
	const rightKey = policy.caseSensitive ? right : right.toLowerCase();
	return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
}

function compareSegments(left: readonly string[], right: readonly string[], policy: PathComparisonPolicy): number {
	const sharedLength = Math.min(left.length, right.length);
	for (let index = 0; index < sharedLength; index += 1) {
		const comparison = comparePathPart(left[index]!, right[index]!, policy);
		if (comparison !== 0) return comparison;
	}
	return left.length - right.length;
}

/**
 * Letter case is ignored on every host, so a record named `notes.MD` is never
 * skipped on one system and checked on another.
 */
export function isMarkdownName(name: string): boolean {
	return name.toLowerCase().endsWith(MARKDOWN_EXTENSION);
}

export function isTemplateReference(segments: readonly string[]): boolean {
	return segments.at(-1) === TEMPLATE_NAME;
}

export function sortReferences(
	references: readonly string[],
	segmentsOf: (reference: string) => readonly string[],
	policy: PathComparisonPolicy,
): string[] {
	return [...references].sort((left, right) => compareSegments(segmentsOf(left), segmentsOf(right), policy));
}
