/**
 * Durable feature documents for the catalog validation case.
 */

/** A durable feature file whose requirements carry the given ticks. */
export function makeFeatureDocument(status: "achieved" | "partial" | "not started", ticks: readonly boolean[]): string {
	return [
		"# Sample feature",
		"",
		"The feature states what it is in one paragraph.",
		"",
		`**Status:** ${status}`,
		"",
		"## Requirements",
		"",
		...ticks.map(
			(ticked, index) => `- [${ticked ? "x" : " "}] R${index + 1} — requirement ${index + 1} remains true.`,
		),
		"",
	].join("\n");
}
