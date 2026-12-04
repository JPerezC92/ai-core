/**
 * Application operation: verify one destination's distribution state.
 *
 * Read-only and content-agnostic. It answers three questions and nothing else:
 * is every desired path present, does the inventory still match the desired
 * set, and is the pinned revision the requested one. It never compares file
 * content, never writes, and never synchronizes a blocker.
 */

import { isExcludedSource, protectedExclusionFailure, withOptOuts } from "#domain/synchronization/bindings.ts";
import { editorMismatch, effectiveEditor } from "#domain/synchronization/editor-profile.ts";
import { drift, failed, invalid, succeeded, type OperationOutcome } from "#domain/synchronization/failures.ts";
import type { BindingsStore, ClearanceStore, FilesystemLayout } from "#domain/synchronization/ports.ts";

import { invalidClearance, readClearanceModes } from "./clearance-modes.ts";
import type { SynchronizationRequest } from "./requests.ts";

/** Collaborators the verification needs. */
export type VerifyDestinationsDependencies = {
	readonly bindings: BindingsStore;
	readonly clearance: ClearanceStore;
	readonly layout: FilesystemLayout;
};

export class VerifyDestinations {
	readonly #dependencies: VerifyDestinationsDependencies;

	constructor(dependencies: VerifyDestinationsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: SynchronizationRequest): Promise<OperationOutcome> {
		const { bindings, clearance: store, layout } = this.#dependencies;

		const loaded = await bindings.load(request.bindingsPath);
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

		const clearance = await readClearanceModes(store, layout, request.sourceRoot, editor);
		const clearancePath = layout.join(request.sourceRoot, "distribution-clearance.json");
		if (!clearance.exists) {
			return failed(drift(`missing clearance file: ${clearancePath}`));
		}
		if (clearance.entries === null) {
			return failed(invalidClearance(clearancePath, clearance));
		}

		const desired = new Set<string>();
		for (const [source, destination] of clearance.destinations) {
			if (isExcludedSource(source, document.exclude)) {
				continue;
			}
			desired.add(destination);
		}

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

		if (document.coreRevision !== request.sourceRevision) {
			return failed(drift("revision drift: bindings revision does not match source"));
		}

		return succeeded("current");
	}
}
