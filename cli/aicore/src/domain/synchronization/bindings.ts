/**
 * The bindings document: its schema rule and its declarations.
 *
 * The document's *schema* is the contract's; its YAML spelling is not, so the
 * representation mapping lives at the infrastructure boundary and this module
 * sees plain parsed data. A binding carries no persisted mode in the contract —
 * the source clearance owns the distribution mode — so `declaredMode` is only
 * the in-memory hint a persisted `mode:` key or an `init` declaration supplies,
 * and it is dropped when the document is written again.
 */

import {
	BINDING_MODES,
	type BindingMode,
	type DistributionUnit,
	MODE_RAW,
	PROTECTED_EXCLUSION_SOURCES,
	SCHEMA_VERSION,
	SELECTABLE_UNITS,
} from "./constants.ts";
import { type EditorProfile, isEditorProfile } from "./editor-profile.ts";
import type { ClearanceEntry } from "./clearance.ts";
import { type SynchronizationFailure, drift, invalid } from "./failures.ts";
import { isSafeRelativePath } from "./paths.ts";

/** One source file and the destination files that mirror it. */
export type BindingEntry = {
	readonly source: string;
	readonly destinations: readonly string[];
	/** The declaration hint; never persisted. */
	readonly declaredMode: BindingMode;
};

/** The bindings document. */
export type BindingsDocument = {
	/** The editor profile the destination was enrolled for; `null` when unrecorded. */
	readonly editor: EditorProfile | null;
	/**
	 * The cleared sources this destination opts out of: file paths, and directory
	 * roots ending in `/`. Empty when the destination declares none.
	 */
	readonly exclude: readonly string[];
	/**
	 * The optional units this destination receives; the baseline always travels.
	 *
	 * A document that records none receives every selectable unit, which is the
	 * behaviour of an inventory written before units existed. The value is
	 * normalized on read: a subset of `SELECTABLE_UNITS`, in contract order.
	 */
	readonly units: readonly DistributionUnit[];
	readonly bindings: readonly BindingEntry[];
};

/** The document's persisted shape, as plain data for the representation writer. */
export type BindingsRecord = {
	readonly schema: number;
	readonly editor?: string;
	/** Written only when the destination narrows the selectable units. */
	readonly units?: readonly string[];
	/** Written only when the destination declares at least one opt-out. */
	readonly exclude?: readonly string[];
	readonly bindings: readonly {
		readonly source: string;
		readonly destinations: readonly string[];
	}[];
};

/**
 * Validate a parsed bindings document.
 *
 * `null` reports a malformed document: a wrong schema label, an unsafe or
 * duplicated path, or a shape the schema does not allow. Validation happens
 * before any filesystem operation uses a path from it.
 */
export function parseBindingsDocument(data: unknown): BindingsDocument | null {
	if (!isRecord(data) || data["schema"] !== SCHEMA_VERSION) {
		return null;
	}
	const rawBindings = data["bindings"];
	if (!Array.isArray(rawBindings)) {
		return null;
	}
	const seen = new Set<string>();
	const bindings: BindingEntry[] = [];
	for (const rawEntry of rawBindings) {
		const entry = readBindingEntry(rawEntry, seen);
		if (entry === null) {
			return null;
		}
		bindings.push(entry);
	}
	const editor = readEditor(data["editor"]);
	if (editor === undefined) {
		return null;
	}
	const exclude = readExclusions(data["exclude"]);
	if (exclude === null) {
		return null;
	}
	const units = readUnits(data["units"]);
	if (units === null) {
		return null;
	}
	return {
		editor,
		exclude,
		units,
		bindings,
	};
}

/**
 * Project a validated document onto its persisted shape.
 *
 * The editor profile is written only when the document records one, so a
 * destination enrolled before editor profiles existed keeps its own shape. The
 * units are written only when the selection is narrower than every selectable
 * unit, so an ordinary full install keeps the inventory it always had.
 */
export function bindingsRecord(document: BindingsDocument): BindingsRecord {
	const record: BindingsRecord = {
		schema: SCHEMA_VERSION,
		...(document.editor === null ? {} : { editor: document.editor }),
		...(receivesEveryUnit(document.units) ? {} : { units: [...document.units] }),
		...(document.exclude.length === 0 ? {} : { exclude: [...document.exclude] }),
		bindings: document.bindings.map((entry) => ({
			source: entry.source,
			destinations: [...entry.destinations],
		})),
	};
	return record;
}

/** Whether a selection receives every selectable unit. */
function receivesEveryUnit(units: readonly DistributionUnit[]): boolean {
	return SELECTABLE_UNITS.every((unit) => units.includes(unit));
}

/** Return whether one declared opt-out covers a cleared source.
 *
 *
 * A persisted or declared `raw` whose source clearance is not `raw` fails closed:
 * the declaration is a leftover hint, and silence would let the wrong mode win.
 */
export function bindingModeConflict(
	entry: BindingEntry,
	modes: ReadonlyMap<string, BindingMode>,
): SynchronizationFailure | null {
	const mode = modes.get(entry.source);
	if (entry.declaredMode === MODE_RAW && mode !== undefined && mode !== MODE_RAW) {
		return invalid(`binding mode 'raw' conflicts with source clearance mode '${mode}' for ${entry.source}`);
	}
	return null;
}

/** Return whether one declared opt-out covers a cleared source.
 *
 * An entry ending in `/` is a directory root and covers every source under it;
 * every other entry names one source exactly. A source is never covered by a
 * prefix that is not a directory root, so `.agents/skills/op` does not opt out
 * `.agents/skills/op-model/SKILL.md`.
 */
export function isExcludedSource(source: string, exclude: readonly string[]): boolean {
	return exclude.some((entry) => (entry.endsWith("/") ? source.startsWith(entry) : source === entry));
}

/**
 * Apply a destination's declared opt-outs to its document.
 *
 * An opted-out source keeps no binding — `apply` and `check` treat it as
 * unmanaged, so it earns no write, no drift and no uncleared-source failure.
 */
export function withOptOuts(document: BindingsDocument): BindingsDocument {
	if (document.exclude.length === 0) {
		return document;
	}
	const kept = document.bindings.filter((entry) => !isExcludedSource(entry.source, document.exclude));
	return kept.length === document.bindings.length ? document : { ...document, bindings: kept };
}

/**
 * Return whether one declared opt-out overlaps a protected source.
 *
 * An entry always covers its own source and, when it is a directory root, every
 * source under it; a protected directory root additionally covers itself and
 * everything beneath it, so naming one of its files — or one of its own
 * descendant directories — is refused as surely as naming the root. This is a
 * separate predicate because `isExcludedSource` answers only the first two
 * directions, and its callers depend on that narrower meaning.
 */
function coversProtectedSource(entry: string, protectedSource: string): boolean {
	if (entry === protectedSource) {
		return true;
	}
	if (protectedSource.endsWith("/") && entry.startsWith(protectedSource)) {
		return true;
	}
	return entry.endsWith("/") && protectedSource.startsWith(entry);
}

/**
 * Return the refusal a declared opt-out earns when it names a protected source.
 *
 * The root runtime file, the harness configuration and the shared tooling
 * standard are the destination's baseline: disabling any of them would remove
 * the rule set, the configuration the enrollment merges, or the configuration
 * the distributed skills resolve against, so the request is malformed and
 * nothing is written.
 */
export function protectedExclusionFailure(document: BindingsDocument): SynchronizationFailure | null {
	const named = PROTECTED_EXCLUSION_SOURCES.filter((source) =>
		document.exclude.some((entry) => coversProtectedSource(entry, source)),
	);
	if (named.length === 0) {
		return null;
	}
	return invalid(
		`protected exclusion: ${named.join(", ")} cannot be excluded; ` + "it is a mandatory baseline resource",
	);
}

/**
 * What the source tree and the clearance registry establish about the bound
 * sources, gathered as facts so the lifecycle decision stays in this domain.
 */
export type SourceFacts = {
	/** Sources the source tree still holds. */
	readonly present: ReadonlySet<string>;
	/** Sources the registry distributes to this destination's editor. */
	readonly cleared: ReadonlySet<string>;
	/** Sources the registry still covers but no longer delivers to that editor. */
	readonly withdrawn: ReadonlySet<string>;
};

/**
 * Return the destinations more than one live binding claims.
 *
 * A destination belongs to one source. A document naming it twice cannot say
 * which source owns it, and the persisted document would be rejected by
 * {@link parseBindingsDocument} on the next read, so the run is refused before
 * any filesystem mutation rather than persisting it.
 */
export function duplicatedDestinations(document: BindingsDocument): readonly string[] {
	const seen = new Set<string>();
	const duplicated: string[] = [];
	for (const entry of document.bindings) {
		for (const destination of entry.destinations) {
			if (!seen.has(destination)) {
				seen.add(destination);
				continue;
			}
			if (!duplicated.includes(destination)) {
				duplicated.push(destination);
			}
		}
	}
	return duplicated;
}

/**
 * Return the drift a bound source earns when clearance declares another
 * destination than the bindings record.
 *
 * The registry's per-editor destination is the registry's own decision, so a
 * changed one is a destination-owned migration: rewriting the bindings here
 * would move a destination's files without the operator asking, and calling the
 * destination current would hide the divergence. Only a record that declares
 * that dimension is compared — where it declares none, the destination comes
 * from the destination's own `root:` detection or an explicit declaration, and
 * the registry makes no claim to contradict.
 */
export function destinationDrift(
	document: BindingsDocument,
	entries: ReadonlyMap<string, ClearanceEntry>,
	declared: ReadonlyMap<string, string>,
): SynchronizationFailure | null {
	for (const entry of document.bindings) {
		const record = entries.get(entry.source);
		if (record === undefined || record.editors === null) {
			continue;
		}
		const destination = declared.get(entry.source);
		if (destination === undefined) {
			continue;
		}
		if (entry.destinations.length === 1 && entry.destinations[0] === destination) {
			continue;
		}
		return drift(
			`destination drift: ${entry.source} is bound to '${entry.destinations.join(", ")}' but the ` +
				`clearance registry now declares '${destination}'; a changed destination is the ` +
				"destination owner's migration, and nothing was written",
		);
	}
	return null;
}

function readBindingEntry(rawEntry: unknown, seenDestinations: Set<string>): BindingEntry | null {
	if (!isRecord(rawEntry)) {
		return null;
	}
	const source = rawEntry["source"];
	const destinations = rawEntry["destinations"];
	const rawMode = rawEntry["mode"] ?? MODE_RAW;
	if (typeof source !== "string" || !isSafeRelativePath(source)) {
		return null;
	}
	if (!Array.isArray(destinations) || destinations.length === 0) {
		return null;
	}
	const mode = BINDING_MODES.find((candidate) => candidate === rawMode);
	if (mode === undefined) {
		return null;
	}
	const resolved: string[] = [];
	for (const destination of destinations) {
		if (typeof destination !== "string" || !isSafeRelativePath(destination)) {
			return null;
		}
		if (seenDestinations.has(destination)) {
			return null;
		}
		seenDestinations.add(destination);
		resolved.push(destination);
	}
	return { source, destinations: resolved, declaredMode: mode };
}

/**
 * Return the declared opt-outs, `[]` for none, or `null` when invalid.
 *
 * An entry is a cleared source path under the same canonical safe relative POSIX
 * rule every other persisted path follows; a directory root is that path with a
 * trailing `/`. Anything else is malformed bindings rather than an opt-out this
 * engine would guess at.
 */
function readExclusions(value: unknown): readonly string[] | null {
	if (value === null || value === undefined) {
		return [];
	}
	if (!Array.isArray(value)) {
		return null;
	}
	const exclude: string[] = [];
	for (const entry of value) {
		if (typeof entry !== "string") {
			return null;
		}
		const path = entry.endsWith("/") ? entry.slice(0, -1) : entry;
		if (path === "" || !isSafeRelativePath(path)) {
			return null;
		}
		exclude.push(entry);
	}
	return exclude;
}

/**
 * Return the enrolled editor profile, `null` for none, or `undefined` when the
 * document names an editor this build does not implement.
 *
 * An unknown editor is malformed rather than unrecorded: a document written for
 * another editor says what it was enrolled for, and reading it as unrecorded
 * would deliver that editor's payload to the wrong one.
 */
function readEditor(value: unknown): EditorProfile | null | undefined {
	if (value === null || value === undefined) {
		return null;
	}
	if (typeof value !== "string" || !isEditorProfile(value)) {
		return undefined;
	}
	return value;
}

/**
 * Return the selected units, every selectable unit when the document declares
 * none, or `null` when the declaration is not a selection this build accepts.
 *
 * Absence means both units, not none: an inventory written before units existed
 * keeps receiving the whole distribution. A declaration the schema does not
 * define is malformed rather than coerced, so a narrower selection is never
 * guessed from a typo.
 */
function readUnits(value: unknown): readonly DistributionUnit[] | null {
	if (value === null || value === undefined) {
		return [...SELECTABLE_UNITS];
	}
	if (!Array.isArray(value)) {
		return null;
	}
	const selected = new Set<DistributionUnit>();
	for (const entry of value) {
		const unit = SELECTABLE_UNITS.find((candidate) => candidate === entry);
		if (unit === undefined || selected.has(unit)) {
			return null;
		}
		selected.add(unit);
	}
	return SELECTABLE_UNITS.filter((unit) => selected.has(unit));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
