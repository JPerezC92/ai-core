/**
 * Application operation: verify one destination's distribution state.
 *
 * Read-only and content-agnostic. It answers three questions and nothing else:
 * is every desired path present, does the inventory still match the desired
 * set, and is the pinned revision the requested one. It never compares file
 * content and never writes.
 */

import { admitBindings, protectedExclusionFailure, withOptOuts } from "#domain/synchronization/bindings.ts";
import {
	BASELINE_UNIT,
	CLEARANCE_FILENAME,
	type DistributionUnit,
	SELECTABLE_UNITS,
} from "#domain/synchronization/constants.ts";
import { desiredDistribution } from "#domain/synchronization/desired-distribution.ts";
import { editorMismatch, effectiveEditor } from "#domain/synchronization/editor-profile.ts";
import { drift, failed, invalid, succeeded, type OperationOutcome } from "#domain/synchronization/failures.ts";
import type { BindingsStore, FilesystemLayout } from "#domain/synchronization/ports.ts";

import { invalidClearance, type ReadClearanceModes } from "./clearance-modes.ts";
import type { SynchronizationRequest } from "./requests.ts";

/** Collaborators the verification needs. */
export type VerifyDestinationsDependencies = {
	readonly bindings: BindingsStore;
	readonly clearanceModes: ReadClearanceModes;
	readonly layout: FilesystemLayout;
};

export class VerifyDestinations {
	readonly #dependencies: VerifyDestinationsDependencies;

	constructor(dependencies: VerifyDestinationsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: SynchronizationRequest): Promise<OperationOutcome> {
		const { bindings, clearanceModes, layout } = this.#dependencies;

		const declared = await bindings.load(request.bindingsPath);
		const loaded = declared === null ? null : admitBindings(declared);
		if (loaded === null) {
			return failed(invalid(`invalid bindings: ${request.bindingsPath}`));
		}

		const mismatch = editorMismatch(loaded.editor, request.editor);
		if (mismatch !== null) {
			return failed(mismatch);
		}
		const editor = effectiveEditor(request.editor, loaded.editor);

		const protectedExclusion = protectedExclusionFailure(loaded);
		if (protectedExclusion !== null) {
			return failed(protectedExclusion);
		}

		const document = withOptOuts(loaded);
		const units = request.units ?? loaded.units;

		const clearance = await clearanceModes.execute(request.sourceRoot, editor);
		const clearancePath = layout.join(request.sourceRoot, CLEARANCE_FILENAME);
		if (!clearance.exists) {
			return failed(drift(`missing clearance file: ${clearancePath}`));
		}
		if (clearance.entries === null) {
			return failed(invalidClearance(clearancePath, clearance));
		}

		const desired = new Set(
			desiredDistribution(clearance.destinations, clearance.entries, document.exclude, units).map(
				([, destination]) => destination,
			),
		);

		for (const destination of desired) {
			const path = layout.join(request.destinationRoot, destination);
			if (!(await layout.isFile(path))) {
				return failed(drift(`missing managed file: ${path}`));
			}
		}

		for (const entry of document.bindings) {
			for (const destination of entry.destinations) {
				if (!desired.has(destination)) {
					return failed(drift(`managed path no longer distributed: ${destination}; run apply to retire it`));
				}
			}
		}

		return succeeded(`current (units: ${unitsInContractOrder(units).join(", ")})`);
	}
}

/** The units a verified selection covers, in contract order, baseline first. */
function unitsInContractOrder(units: readonly DistributionUnit[]): readonly DistributionUnit[] {
	return [BASELINE_UNIT, ...SELECTABLE_UNITS.filter((unit) => units.includes(unit))];
}
