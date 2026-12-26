/**
 * The bindings document and the rules its declarations obey.
 *
 * A binding carries no persisted mode in the contract —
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
	SELECTABLE_UNITS,
} from "./constants.ts";
import { type EditorProfile, isEditorProfile } from "./editor-profile.ts";
import { type SynchronizationFailure, invalid } from "./failures.ts";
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

/** One binding as the persisted document declares it, not yet admitted. */
export type BindingDeclaration = {
	readonly source: unknown;
	readonly destinations: unknown;
	readonly mode: unknown;
};

/** The bindings document as declared, not yet admitted. */
export type BindingsDeclaration = {
	readonly editor: unknown;
	readonly exclude: unknown;
	readonly units: unknown;
	readonly bindings: readonly BindingDeclaration[];
};

/**
 * Admit a declared bindings document.
 *
 * `null` refuses the whole document: an unsafe or duplicated path, or a value
 * the contract does not allow. Admission happens before any filesystem operation
 * uses a path from it.
 */
export function admitBindings(declared: BindingsDeclaration): BindingsDocument | null {
	const seen = new Set<string>();
	const bindings: BindingEntry[] = [];
	for (const declaredEntry of declared.bindings) {
		const entry = admitBindingEntry(declaredEntry);
		if (entry === null) {
			return null;
		}
		for (const destination of entry.destinations) {
			if (seen.has(destination)) {
				return null;
			}
			seen.add(destination);
		}
		bindings.push(entry);
	}
	const editor = admitEditor(declared.editor);
	if (editor === undefined) {
		return null;
	}
	const exclude = admitExclusions(declared.exclude);
	if (exclude === null) {
		return null;
	}
	const units = admitUnits(declared.units);
	if (units === null) {
		return null;
	}
	return { editor, exclude, units, bindings };
}

function admitBindingEntry(declared: BindingDeclaration): BindingEntry | null {
	const { source, destinations } = declared;
	const rawMode = declared.mode ?? MODE_RAW;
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
function admitExclusions(value: unknown): readonly string[] | null {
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
function admitEditor(value: unknown): EditorProfile | null | undefined {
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
function admitUnits(value: unknown): readonly DistributionUnit[] | null {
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

/**
 * Return the refusal a binding earns when its declared mode contradicts the clearance.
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
