/**
 * The bindings document and the rules its declarations obey.
 *
 * A binding carries no persisted mode in the contract —
 * the source clearance owns the distribution mode — so `declaredMode` is only
 * the in-memory hint a persisted `mode:` key or an `init` declaration supplies,
 * and it is dropped when the document is written again.
 */

import { type BindingMode, type DistributionUnit, MODE_RAW, PROTECTED_EXCLUSION_SOURCES } from "./constants.ts";
import type { EditorProfile } from "./editor-profile.ts";
import { type SynchronizationFailure, invalid } from "./failures.ts";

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
