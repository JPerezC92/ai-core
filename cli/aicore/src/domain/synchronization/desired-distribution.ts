/**
 * The desired distribution: which cleared sources one destination receives.
 *
 * Applying and verifying share this rule, so they never disagree on the set.
 */

import { isExcludedSource } from "./bindings.ts";
import { type ClearanceEntry, withinSelectedUnits } from "./clearance.ts";
import type { DistributionUnit } from "./constants.ts";

export function desiredDistribution(
	destinations: ReadonlyMap<string, string>,
	entries: ReadonlyMap<string, ClearanceEntry>,
	exclude: readonly string[],
	units: readonly DistributionUnit[],
): readonly (readonly [source: string, destination: string])[] {
	return [...destinations].filter(
		([source]) => !isExcludedSource(source, exclude) && withinSelectedUnits(source, entries, units),
	);
}
