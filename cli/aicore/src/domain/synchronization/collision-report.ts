/**
 * The collision report (pure).
 *
 * A long collision list is written to one destination-local document before the
 * adoption question. It states every detected collision with its exact path and
 * factual reason, what confirming would do, and what declining would do. It is
 * readable with no knowledge of where the distribution came from, and it asks
 * for no repair procedure, agent or history investigation.
 */

/** One path whose current content would be replaced by adoption. */
export type Collision = {
	/** Destination-relative path. */
	readonly path: string;
	/** The factual reason this path is a collision. */
	readonly reason: string;
};

/** What one adoption report carries. */
export type CollisionReportInput = {
	/** The destination root the run was asked to update. */
	readonly destination: string;
	/** Every collision the preflight collected. */
	readonly collisions: readonly Collision[];
};

/** Render the adoption report for a long collision list. */
export function renderCollisionReport(input: CollisionReportInput): string {
	const lines: string[] = [
		"# Synchronization — existing files at Core paths",
		"",
		`Destination: ${input.destination}`,
		"",
		"**Outcome: awaiting your decision.** Nothing has been written.",
		"",
		"## Existing files",
		"",
	];

	for (const collision of input.collisions) {
		lines.push(`- \`${collision.path}\` — ${collision.reason}`);
	}

	lines.push(
		"",
		"## If you confirm",
		"",
		"- Each file above is replaced by the Core's version.",
		"- The managed-path inventory records each path as Core-owned.",
		"",
		"## If you decline",
		"",
		"- No distributed file is created, updated or deleted.",
		"- No project-owned file is modified.",
		"- The managed-path inventory is not written.",
		"",
	);

	return lines.join("\n");
}
