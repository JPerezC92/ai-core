/**
 * Infrastructure: mapping between parsed bindings data and the bindings document.
 *
 * The document's *schema* is the contract's; its YAML spelling is not, so this
 * module sees plain parsed data.
 */

import type { BindingEntry, BindingsDocument } from "#domain/synchronization/bindings.ts";
import {
	BINDING_MODES,
	type DistributionUnit,
	MODE_RAW,
	SCHEMA_VERSION,
	SELECTABLE_UNITS,
} from "#domain/synchronization/constants.ts";
import { type EditorProfile, isEditorProfile } from "#domain/synchronization/editor-profile.ts";
import { isSafeRelativePath } from "#domain/synchronization/paths.ts";

import { isRecord } from "./is-record.ts";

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
		const entry = readBindingEntry(rawEntry);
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

function readBindingEntry(rawEntry: unknown): BindingEntry | null {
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
