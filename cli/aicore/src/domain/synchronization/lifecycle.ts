/**
 * The synchronization lifecycle (pure).
 *
 * One path's operation depends on three facts only: whether the managed-path
 * inventory already records the path as Core-owned, whether the desired
 * distribution contains it, and whether it exists on disk.
 *
 * The inventory records ownership, not existence. A managed path that is absent
 * is recreated only while the distribution still desires it; once the path
 * leaves the desired distribution, its absence is the completed state and the
 * run performs no operation on it. Nothing here reads file content.
 */

/** What one run does with one path. */
export type LifecycleOperation = "update" | "create" | "delete" | "none" | "collision" | "ignore";

/** The facts that decide one path's operation. */
export type PathState = {
	readonly path: string;
	readonly managed: boolean;
	readonly desired: boolean;
	readonly exists: boolean;
};

/** One path with the operation the lifecycle assigns it. */
export type ClassifiedPath = PathState & { readonly operation: LifecycleOperation };

/**
 * Decide one path's operation.
 *
 * A desired path that exists while the inventory does not own it is a collision:
 * a project-owned file is never adopted or overwritten automatically.
 */
export function operationFor(state: Omit<PathState, "path">): LifecycleOperation {
	if (state.desired) {
		if (!state.exists) {
			return "create";
		}
		return state.managed ? "update" : "collision";
	}
	if (!state.managed) {
		return "ignore";
	}
	return state.exists ? "delete" : "none";
}

/** Every path's operation, preserving the order supplied. */
export function classifyPaths(states: readonly PathState[]): readonly ClassifiedPath[] {
	return states.map((state) => ({ ...state, operation: operationFor(state) }));
}

/**
 * The paths one run must consider: the union of the managed inventory and the
 * desired distribution, deduplicated and sorted.
 *
 * A path's presence in either set is what the lifecycle asks about; a path in
 * neither is outside the run and needs no probe.
 */
export function lifecyclePaths(managed: readonly string[], desired: readonly string[]): readonly string[] {
	return [...new Set([...managed, ...desired])].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
}

/** Whether any ownership collision exists among the classified paths. */
export function blocksDistribution(classified: readonly ClassifiedPath[]): boolean {
	return classified.some((entry) => entry.operation === "collision");
}
