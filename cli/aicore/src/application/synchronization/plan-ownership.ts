/**
 * Application operation: classify every path one run must consider.
 *
 * The run's paths are the union of the managed inventory and the desired
 * distribution. For each one this operation observes existence only — never
 * content — and hands the three facts to the domain's lifecycle table, which
 * decides the operation. Nothing is written and nothing is interpreted.
 */

import { type ClassifiedPath, classifyPaths, lifecyclePaths } from "#domain/synchronization/lifecycle.ts";

/** The collaborator this operation needs: existence, without content. */
export type OwnershipProbe = {
	readonly join: (root: string, path: string) => string;
	readonly exists: (path: string) => Promise<boolean>;
};

/** What one run is classifying. */
export type OwnershipRequest = {
	readonly destinationRoot: string;
	/** Destination paths the inventory already records as Core-owned. */
	readonly managed: readonly string[];
	/** Destination paths the desired distribution contains. */
	readonly desired: readonly string[];
};

/** Collaborators the classification needs. */
export type PlanOwnershipDependencies = {
	readonly probe: OwnershipProbe;
};

export class PlanOwnership {
	readonly #dependencies: PlanOwnershipDependencies;

	constructor(dependencies: PlanOwnershipDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: OwnershipRequest): Promise<readonly ClassifiedPath[]> {
		const { probe } = this.#dependencies;
		const managed = new Set(request.managed);
		const desired = new Set(request.desired);

		const states = await Promise.all(
			lifecyclePaths(request.managed, request.desired).map(async (path) => ({
				path,
				managed: managed.has(path),
				desired: desired.has(path),
				exists: await probe.exists(probe.join(request.destinationRoot, path)),
			})),
		);

		return classifyPaths(states);
	}
}
