/**
 * Use case: verify every destination against the pinned source revision.
 *
 * Read-only apart from the root runtime file's reconciliation blocker, which
 * `check` synchronizes so a destination cannot be reported current while its
 * outstanding reconciliation is invisible. The blocker is synced before the
 * revision and payload comparisons, and every comparison stops at the first
 * difference: one drift report per run is the operator contract.
 */

import { CLEARANCE_FILENAME, MODE_MERGE, MODE_RAW, MODE_REGION, ROLE_ROOT } from "#domain/synchronization/constants.ts";
import {
	bindingModeConflict,
	destinationDrift,
	nonRegionDestinations,
	normalizePending,
	protectedExclusionFailure,
	withOptOuts,
	withheldSources,
} from "#domain/synchronization/bindings.ts";
import { drift, failed, invalid, succeeded, type OperationOutcome } from "#domain/synchronization/failures.ts";
import { omitMcpServersOf, rootRoleOf } from "#domain/synchronization/clearance.ts";
import { isMerged } from "#domain/synchronization/merge.ts";
import { editorMismatch, effectiveEditor } from "#domain/synchronization/editor-profile.ts";
import { frontmatterIsCurrent, splitFrontmatter } from "#domain/synchronization/frontmatter.ts";
import { splitRegions } from "#domain/synchronization/regions.ts";
import {
	managedDocumentKind,
	missingRegionSources,
	retiredLayoutOf,
	retiredLayoutReason,
	type RetiredLayout,
} from "#domain/synchronization/reconciliation.ts";
import type {
	BindingsStore,
	ClearanceStore,
	DestinationFiles,
	FilesystemLayout,
	SourceFiles,
	WriteTargetGuard,
} from "#domain/synchronization/ports.ts";

import { invalidClearance, readClearanceModes, sourceFacts } from "./clearance-modes.ts";
import { projectName } from "./project-name.ts";
import type { SynchronizationRequest } from "./requests.ts";

/** Collaborators the verification needs. */
export type VerifyDestinationsDependencies = {
	readonly bindings: BindingsStore;
	readonly clearance: ClearanceStore;
	readonly sources: SourceFiles;
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
	readonly guard: WriteTargetGuard;
};

export class VerifyDestinations {
	readonly #dependencies: VerifyDestinationsDependencies;

	constructor(dependencies: VerifyDestinationsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: SynchronizationRequest): Promise<OperationOutcome> {
		const { bindings, clearance: clearanceStore, sources, destinations, layout, guard } = this.#dependencies;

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

		// An opted-out source is unmanaged: it has no binding, so it earns no drift
		// and no uncleared-source failure. Its destination stays in `pending` until
		// the destination owner removes the file, so the destination is reported as
		// not current rather than silently accepted.
		const document = withOptOuts(loaded);

		const clearance = await readClearanceModes(clearanceStore, layout, request.sourceRoot, editor);

		const refusal = await guard.refuse({
			command: "check",
			sourceRoot: request.sourceRoot,
			destinationRoot: request.destinationRoot,
			bindingsPath: request.bindingsPath,
			document,
			modes: clearance.modes,
			newRawDestinations: new Set<string>(),
		});
		if (refusal !== null) {
			return failed(refusal);
		}

		const clearancePath = layout.join(request.sourceRoot, CLEARANCE_FILENAME);
		if (!clearance.exists) {
			return failed(drift(`missing clearance file: ${clearancePath}`));
		}
		if (clearance.entries === null) {
			return failed(invalidClearance(clearancePath, clearance));
		}

		for (const entry of document.bindings) {
			const conflict = bindingModeConflict(entry, clearance.modes);
			if (conflict !== null) {
				return failed(conflict);
			}
		}

		// A source the tree no longer holds is retired when the whole file belonged
		// to the source, and blocked when its destination holds project-owned
		// content. The blocker is synchronized before either answer is reported, so
		// the destination sees the reason even though this run fails.
		// The domain classifies every bound source; the checks below read only what it
		// calls distributable, and the blocker carries everything it preserved.
		const facts = await sourceFacts(document, clearance, editor, request.sourceRoot, layout);
		const withheld = withheldSources(document, facts, clearance.entries);
		const plan = withheld.document;
		const nonRegion = nonRegionDestinations(plan, clearance.modes);

		const relocated = destinationDrift(plan, clearance.entries, clearance.destinations);
		if (relocated !== null) {
			return failed(relocated);
		}

		const sourceCores = new Map<string, string>();
		const sourceFrontmatters = new Map<string, string>();
		for (const entry of withheld.distributable) {
			const mode = clearance.modes.get(entry.source);
			if (mode === MODE_RAW || mode === MODE_MERGE) {
				continue;
			}
			const sourcePath = layout.join(request.sourceRoot, entry.source);
			const read = await sources.readCore(sourcePath);
			if (read === null) {
				return failed(drift(`missing source: ${sourcePath}`));
			}
			if (read.kind === "malformed") {
				return failed(invalid(`invalid source markers: ${sourcePath}`));
			}
			sourceCores.set(entry.source, read.core);
			const text = await sources.readText(sourcePath);
			const role = rootRoleOf(clearance.entries?.get(entry.source));
			// A root document's frontmatter is its own: a refresh never transfers
			// source metadata into it, so no source keys are compared against it.
			sourceFrontmatters.set(
				entry.source,
				role === ROLE_ROOT || text === null ? "" : splitFrontmatter(text).frontmatter,
			);
		}

		const stalePending = plan.pending.filter((path) => nonRegion.has(path));

		// A managed file's own layout can still owe a one-time cleanup after the
		// core region matches: `apply` and `init` record it in `pending`, and this
		// run reports it even when the destination has already cleared that list.
		// A root document's title is actionable only once its core region matches,
		// so a stale managed region is reported as its own drift instead.
		const retiredLayout: RetiredLayout[] = [];
		for (const entry of withheld.distributable) {
			if (clearance.modes.get(entry.source) !== MODE_REGION) {
				continue;
			}
			const role = rootRoleOf(clearance.entries?.get(entry.source));
			const sourceCore = sourceCores.get(entry.source) ?? "";
			for (const destination of entry.destinations) {
				const destinationPath = layout.join(request.destinationRoot, destination);
				if (!(await layout.isFile(destinationPath))) {
					continue;
				}
				const destinationText = await destinations.readText(destinationPath);
				if (destinationText === null) {
					continue;
				}
				const split = splitRegions(destinationText);
				// Root title evidence is actionable only once the managed region
				// matches: before that, a title move would fight the pending refresh.
				const managedContentCurrent = split !== null && split.region === sourceCore;
				const evidence = retiredLayoutOf(
					destination,
					destinationText,
					managedDocumentKind(destination, role),
					managedContentCurrent,
				);
				if (evidence !== null) {
					retiredLayout.push(evidence);
				}
			}
		}

		await layout.syncBlocker(
			request.destinationRoot,
			plan,
			normalizePending(plan.pending, nonRegion),
			missingRegionSources(withheld.requiresReconciliation),
			retiredLayout,
		);

		// A retired source is reported, not repaired: the destination has to run the
		// synchronization that removes the managed copy it still holds.
		const retired = withheld.retired[0];
		if (retired !== undefined) {
			return failed(
				drift(
					`source no longer distributed: ${retired.source} (${retired.reason}); ` +
						`run apply or init to retire ${retired.destinations.join(", ")}`,
				),
			);
		}
		const reconciling = withheld.requiresReconciliation[0];
		if (reconciling !== undefined) {
			return failed(
				drift(
					`reconciliation required: ${reconciling.source} -> ${reconciling.destinations.join(", ")} ` +
						`(${reconciling.reason}); the destination is not current until this project reconciles it`,
				),
			);
		}

		if (stalePending.length > 0) {
			return failed(
				drift(
					"stale raw-bound pending paths cannot be reconciled: " +
						`${stalePending.join(", ")}; run apply or init to normalize the stale binding state`,
				),
			);
		}

		const retirement = retiredLayout[0];
		if (retirement !== undefined) {
			return failed(
				drift(
					`retired layout: ${retirement.destination} (${retiredLayoutReason(retirement)}); ` +
						"the destination is not current until this project reconciles it",
				),
			);
		}

		if (document.coreRevision !== request.sourceRevision) {
			return failed(drift("revision drift: bindings revision does not match source"));
		}

		for (const entry of withheld.distributable) {
			const mode = clearance.modes.get(entry.source);
			const sourcePath = layout.join(request.sourceRoot, entry.source);
			if (mode === MODE_RAW) {
				const sourceBytes = await sources.readBytes(sourcePath);
				if (sourceBytes === null) {
					return failed(drift(`missing source: ${sourcePath}`));
				}
				for (const destination of entry.destinations) {
					const destinationPath = layout.join(request.destinationRoot, destination);
					const destinationBytes = await destinations.readBytes(destinationPath);
					if (destinationBytes === null) {
						return failed(drift(`missing destination: ${destinationPath}`));
					}
					if (!sameBytes(destinationBytes, sourceBytes)) {
						return failed(drift(`raw drift: ${destinationPath}`));
					}
				}
				continue;
			}
			if (mode === MODE_MERGE) {
				const sourceText = await sources.readText(sourcePath);
				if (sourceText === null) {
					return failed(drift(`missing source: ${sourcePath}`));
				}
				for (const destination of entry.destinations) {
					const destinationPath = layout.join(request.destinationRoot, destination);
					if (!(await layout.isFile(destinationPath))) {
						return failed(drift(`missing destination: ${destinationPath}`));
					}
					const destinationText = await destinations.readText(destinationPath);
					if (destinationText === null) {
						return failed(drift(`missing destination: ${destinationPath}`));
					}
					const merged = isMerged(
						sourceText,
						destinationText,
						projectName(request.destinationRoot),
						omitMcpServersOf(clearance.entries?.get(entry.source)),
					);
					if (merged === null) {
						return failed(invalid(`invalid JSONC: ${destinationPath}`));
					}
					if (!merged) {
						return failed(drift(`merge drift: ${destinationPath}`));
					}
				}
				continue;
			}
			const sourceCore = sourceCores.get(entry.source) ?? "";
			const sourceFrontmatter = sourceFrontmatters.get(entry.source) ?? "";
			for (const destination of entry.destinations) {
				const destinationPath = layout.join(request.destinationRoot, destination);
				if (!(await layout.isFile(destinationPath))) {
					return failed(drift(`missing destination: ${destinationPath}`));
				}
				const destinationContent = await destinations.readText(destinationPath);
				const split = destinationContent === null ? null : splitRegions(destinationContent);
				if (split === null) {
					return failed(invalid(`invalid destination markers: ${destinationPath}`));
				}
				if (split.region !== sourceCore) {
					return failed(drift(`region drift: ${destinationPath}`));
				}
				const destinationFrontmatter = splitFrontmatter(split.before).frontmatter;
				if (!frontmatterIsCurrent(destinationFrontmatter, sourceFrontmatter)) {
					return failed(drift(`frontmatter drift: ${destinationPath}`));
				}
			}
		}

		if (plan.pending.length > 0) {
			return failed(drift("pending changes: destination is not current"));
		}
		return succeeded("current");
	}
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
	if (left.length !== right.length) {
		return false;
	}
	return left.every((byte, index) => byte === right[index]);
}
