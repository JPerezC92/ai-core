/**
 * The collision report (pure).
 *
 * A blocked run writes exactly one destination-local document. It states the
 * outcome, every detected collision with its exact path and factual reason, and
 * confirms that no distribution operation and no inventory write happened. It is
 * readable with no knowledge of where the distribution came from, and it asks
 * for no reconciliation phase, agent or history investigation: the reader
 * decides what to do with the named paths.
 */

/** One path a run refuses to touch, and why. */
export type Collision = {
	/** Destination-relative path. */
	readonly path: string;
	/** The factual reason this path is a collision. */
	readonly reason: string;
};

/** What one blocked run reports. */
export type CollisionReportInput = {
	/** The destination root the run was asked to update. */
	readonly destination: string;
	/** Every collision the preflight collected. */
	readonly collisions: readonly Collision[];
};

/** Render the blocked run's report. */
export function renderCollisionReport(input: CollisionReportInput): string {
	const lines: string[] = [
		"# Synchronization blocked — ownership collisions",
		"",
		`Destination: ${input.destination}`,
		"",
		"**Outcome: blocked.** The run performed no distribution operation.",
		"",
		"## Collisions",
		"",
	];

	for (const collision of input.collisions) {
		lines.push(`- \`${collision.path}\` — ${collision.reason}`);
	}

	lines.push(
		"",
		"## What did not happen",
		"",
		"- No distributed file was created, updated or deleted.",
		"- No project-owned file was modified.",
		"- The managed-path inventory was not written.",
		"",
		"## What you decide",
		"",
		"Each path above already exists in this project and is not recorded as Core-owned, so the run will not overwrite or adopt it.",
		"Move or rename the file, or remove it deliberately, and run the update again. Resolving these paths is this project's decision; nothing else is required.",
		"",
	);

	return lines.join("\n");
}
