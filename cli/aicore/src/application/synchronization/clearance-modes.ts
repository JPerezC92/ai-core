/**
 * Application operation: read the clearance registry into the path-to-mode map
 * every command needs.
 *
 * The clearance gate runs before any bound-source payload read or destination
 * mutation, so all three commands share this one preparation step: load the
 * registry, enumerate each directory root, expand the modes and destinations for
 * the editor this run acts for, and report whether the registry was present and
 * readable.
 */

import type { BindingMode } from "#domain/synchronization/constants.ts";
import { type ClearanceEntry, expandClearance } from "#domain/synchronization/clearance.ts";
import { admitClearance } from "#domain/synchronization/clearance-declaration.ts";
import type { PathInspection } from "#domain/ports/path-inspection.ts";
import type { EditorProfile, DeliveryFormat } from "#domain/synchronization/editor-profile.ts";
import { type SynchronizationFailure, invalid } from "#domain/synchronization/failures.ts";
import type { ClearanceStore } from "#domain/synchronization/ports.ts";

/** The clearance state one command works from. */
export type ClearanceModes = {
	readonly modes: ReadonlyMap<string, BindingMode>;
	/** The destination path of every source this editor receives. */
	readonly destinations: ReadonlyMap<string, string>;
	/** The framing each destination receives; a source absent here is verbatim. */
	readonly formats: ReadonlyMap<string, DeliveryFormat>;
	readonly entries: ReadonlyMap<string, ClearanceEntry> | null;
	readonly exists: boolean;
	/** Why a present registry was rejected, or `null` when it parsed. */
	readonly reason: string | null;
};

export type ReadClearanceModesDependencies = {
	readonly clearance: ClearanceStore;
	/** Read-only, so a command that must not write can share this operation. */
	readonly layout: PathInspection;
};

export class ReadClearanceModes {
	readonly #dependencies: ReadClearanceModesDependencies;

	constructor(dependencies: ReadClearanceModesDependencies) {
		this.#dependencies = dependencies;
	}

	/** Load the registry, enumerate its directory roots, and expand its modes. */
	async execute(sourceRoot: string, editor: EditorProfile): Promise<ClearanceModes> {
		const { clearance, layout } = this.#dependencies;
		const loaded = await clearance.load(sourceRoot);
		const admitted = loaded.declarations === null ? null : admitClearance(loaded.declarations);
		if (admitted === null || !admitted.ok) {
			return {
				modes: new Map<string, BindingMode>(),
				destinations: new Map<string, string>(),
				formats: new Map<string, DeliveryFormat>(),
				entries: null,
				exists: loaded.exists,
				reason: admitted === null ? loaded.reason : admitted.reason,
			};
		}
		const { entries } = admitted;
		const enumerated = new Map<string, readonly string[]>();
		for (const key of entries.keys()) {
			if (key.endsWith("/")) {
				enumerated.set(key, await layout.enumerateFilesUnder(layout.join(sourceRoot, key.slice(0, -1))));
			}
		}
		const expansion = expandClearance(entries, enumerated, editor);
		return {
			modes: expansion.modes,
			destinations: expansion.destinations,
			formats: expansion.formats,
			entries,
			exists: loaded.exists,
			reason: null,
		};
	}
}

/**
 * The refusal for a registry that is present but unreadable.
 *
 * The class is malformed input; the reader's reason names what was wrong with
 * the document, so a duplicate declaration is reported as one.
 */
export function invalidClearance(clearancePath: string, clearance: ClearanceModes): SynchronizationFailure {
	const detail = clearance.reason === null ? "" : `: ${clearance.reason}`;
	return invalid(`invalid clearance file: ${clearancePath}${detail}`);
}
