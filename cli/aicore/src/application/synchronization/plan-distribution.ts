/**
 * Application operation: plan one run's distribution.
 *
 * The desired distribution and the managed inventory are classified by the
 * lifecycle table. Any ownership collision blocks the run before a single
 * write. Otherwise every create and update reads its source and produces the
 * write, and every managed path that left the distribution becomes a planned
 * deletion. Content is copied, never interpreted: the merge-mode resource is
 * read as text and merged by key, and a destination that declares the Cursor
 * rule format receives the same bytes behind a fixed frontmatter.
 */

import { MODE_MERGE, type BindingMode } from "#domain/synchronization/constants.ts";
import type { Collision } from "#domain/synchronization/collision-report.ts";
import type { DeliveryFormat } from "#domain/synchronization/editor-profile.ts";
import { CURSOR_RULE_FRONTMATTER } from "#domain/synchronization/editor-profile.ts";
import type { SynchronizationFailure } from "#domain/synchronization/failures.ts";
import { drift, invalid } from "#domain/synchronization/failures.ts";
import { mergeTopLevel } from "#domain/synchronization/merge.ts";
import type { DestinationFiles, FilesystemLayout, SourceFiles } from "#domain/synchronization/ports.ts";

import { PlanOwnership } from "./plan-ownership.ts";
import { projectName } from "./project-name.ts";

/** One path the distribution wants, and the source that supplies it. */
export type DesiredEntry = {
	readonly source: string;
	/** Destination-relative POSIX path. */
	readonly destination: string;
	readonly mode: BindingMode;
	/** Merge mode only: server names a destination never receives. */
	readonly omitMcpServers?: readonly string[];
	/** Merge mode only: cleared destination paths a destination never receives. */
	readonly omitInstructions?: readonly string[];
	/** The framing this destination receives; absent means verbatim. */
	readonly format?: DeliveryFormat;
};

/** One write the run performs. */
export type PlannedWrite =
	| { readonly kind: "text"; readonly path: string; readonly content: string }
	| { readonly kind: "bytes"; readonly path: string; readonly content: Uint8Array };

/** What one run does, or why it refuses. */
export type DistributionPlan =
	| { readonly kind: "blocked"; readonly collisions: readonly Collision[] }
	| { readonly kind: "failed"; readonly failure: SynchronizationFailure }
	| {
			readonly kind: "planned";
			readonly writes: readonly PlannedWrite[];
			/** Destination-relative paths this run deletes after confirmation. */
			readonly deletions: readonly string[];
			/** The inventory this run records once its writes succeed. */
			readonly managed: readonly string[];
	  };

/** What one run distributes. */
export type DistributionRequest = {
	readonly sourceRoot: string;
	readonly destinationRoot: string;
	/** Destination paths the inventory already records as Core-owned. */
	readonly managed: readonly string[];
	readonly desired: readonly DesiredEntry[];
};

/** Collaborators the planner needs. */
export type PlanDistributionDependencies = {
	readonly sources: SourceFiles;
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
	readonly ownership: PlanOwnership;
};

/** The one factual reason an existing path is a collision. */
const COLLISION_REASON = "the path already exists and the inventory does not record it as Core-owned";

export class PlanDistribution {
	readonly #dependencies: PlanDistributionDependencies;

	constructor(dependencies: PlanDistributionDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: DistributionRequest): Promise<DistributionPlan> {
		const { sources, destinations, layout, ownership } = this.#dependencies;

		const classified = await ownership.execute({
			destinationRoot: request.destinationRoot,
			managed: request.managed,
			desired: request.desired.map((entry) => entry.destination),
		});

		const collisions = classified
			.filter((entry) => entry.operation === "collision")
			.map((entry) => ({ path: entry.path, reason: COLLISION_REASON }));
		if (collisions.length > 0) {
			return { kind: "blocked", collisions };
		}

		const desiredByDestination = new Map(request.desired.map((entry) => [entry.destination, entry]));
		const writes: PlannedWrite[] = [];

		for (const entry of classified) {
			if (entry.operation !== "create" && entry.operation !== "update") {
				continue;
			}
			const desired = desiredByDestination.get(entry.path);
			if (desired === undefined) {
				return { kind: "failed", failure: invalid(`undesired managed path reached the plan: ${entry.path}`) };
			}
			const sourcePath = layout.join(request.sourceRoot, desired.source);
			const destinationPath = layout.join(request.destinationRoot, entry.path);

			if (desired.mode === MODE_MERGE) {
				const sourceText = await sources.readText(sourcePath);
				if (sourceText === null) {
					return { kind: "failed", failure: drift(`missing source: ${sourcePath}`) };
				}
				const destinationText = entry.exists ? await destinations.readText(destinationPath) : "{}";
				if (destinationText === null) {
					return { kind: "failed", failure: drift(`missing destination: ${destinationPath}`) };
				}
				const merged = mergeTopLevel(
					sourceText,
					destinationText,
					projectName(request.destinationRoot),
					new Set(desired.omitMcpServers ?? []),
					new Set(desired.omitInstructions ?? []),
				);
				if (merged === null) {
					return { kind: "failed", failure: invalid(`invalid JSONC: ${destinationPath}`) };
				}
				writes.push({ kind: "text", path: destinationPath, content: merged });
				continue;
			}

			const bytes = await sources.readBytes(sourcePath);
			if (bytes === null) {
				return { kind: "failed", failure: drift(`missing source: ${sourcePath}`) };
			}
			if (desired.format === "cursor-rule") {
				// A Cursor destination must load a rule's own text: the file is written
				// behind the always-applied frontmatter, and its bytes are otherwise the
				// source's own. One canonical file therefore serves both editors.
				const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
				writes.push({ kind: "text", path: destinationPath, content: CURSOR_RULE_FRONTMATTER + text });
				continue;
			}
			writes.push({ kind: "bytes", path: destinationPath, content: bytes });
		}

		return {
			kind: "planned",
			writes,
			deletions: classified.filter((entry) => entry.operation === "delete").map((entry) => entry.path),
			managed: request.desired.map((entry) => entry.destination),
		};
	}
}
