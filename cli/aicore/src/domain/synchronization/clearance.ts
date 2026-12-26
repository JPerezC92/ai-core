/**
 * The clearance registry: its records, the unit each one declares, and
 * directory-root expansion.
 *
 * A cleared path is a file record (`mode`, `unit`, optional `editors`, optional
 * `omit_mcp_servers`) or a directory root (a key ending in `/` with a default
 * `mode`, a `unit` and optional per-editor behaviour). Expansion over enumerated
 * paths is pure: the enumeration is infrastructure's, the mode decision is this
 * module's.
 *
 * A record may also name its per-editor destination behaviour: where that editor
 * receives the source, or that the editor does not receive it at all. A record
 * without that dimension reaches every editor at its own path.
 */

import { BASELINE_UNIT, type BindingMode, type DistributionUnit } from "./constants.ts";
import type { DeliveryFormat, EditorDelivery, EditorProfile } from "./editor-profile.ts";

/** One cleared source path with its mode and unit. */
export type ClearanceRecord = {
	readonly kind: "file";
	readonly mode: BindingMode;
	/** The distribution unit this source belongs to. */
	readonly unit: DistributionUnit;
	/** Per-editor destination behaviour; `null` when the record names none. */
	readonly editors: ReadonlyMap<EditorProfile, EditorDelivery> | null;
	/**
	 * Merge-mode only: MCP server names that remain in the source document and are
	 * never written to or required of a destination.
	 */
	readonly omitMcpServers: readonly string[];
};

/** One cleared directory root: a mode, its unit and its per-editor behaviour. */
export type ClearanceDirectoryRoot = {
	readonly kind: "directory-root";
	readonly mode: BindingMode;
	/** The distribution unit every file under the root belongs to. */
	readonly unit: DistributionUnit;
	/** Per-editor destination behaviour; `null` when the record names none. */
	readonly editors: ReadonlyMap<EditorProfile, EditorDelivery> | null;
};

/** One cleared entry of the registry. */
export type ClearanceEntry = ClearanceRecord | ClearanceDirectoryRoot;

/** What one editor receives from the whole cleared set. */
export type ClearanceExpansion = {
	/** The distribution mode of every source this editor receives. */
	readonly modes: ReadonlyMap<string, BindingMode>;
	/** The destination path of every source this editor receives. */
	readonly destinations: ReadonlyMap<string, string>;
	/** The framing each destination receives; a source absent here is verbatim. */
	readonly formats: ReadonlyMap<string, DeliveryFormat>;
};

/**
 * Decide what one editor receives from one cleared entry.
 *
 * A record that names its per-editor behaviour answers for that editor; a record
 * that names none reaches every editor at its own path, which is the layout the
 * shared content uses.
 */
function deliveryForEditor(path: string, entry: ClearanceEntry, editor: EditorProfile): EditorDelivery {
	const declared = entry.editors?.get(editor);
	if (declared !== undefined) {
		return declared;
	}
	return { kind: "delivered", destination: path };
}

/** Merge-mode MCP server names a destination must not receive. */
export function omitMcpServersOf(entry: ClearanceEntry | undefined): ReadonlySet<string> {
	if (entry === undefined || entry.kind !== "file") {
		return new Set();
	}
	return new Set(entry.omitMcpServers);
}

/**
 * Map every cleared path, and every enumerated file under a cleared directory
 * root, to its distribution mode and its destination for one editor.
 *
 * Every enumerated file under a cleared directory root uses the root's default
 * mode and destination. A path `excludedFromDistribution` rejects never joins:
 * dependency installation directories, the version-control directory and
 * interpreter caches are not distribution content.
 * A source the editor does not receive joins neither map: it is not cleared for
 * that editor and cannot be synchronized to it.
 */
export function expandClearance(
	entries: ReadonlyMap<string, ClearanceEntry>,
	enumerated: ReadonlyMap<string, readonly string[]>,
	editor: EditorProfile,
): ClearanceExpansion {
	const modes = new Map<string, BindingMode>();
	const destinations = new Map<string, string>();
	const formats = new Map<string, DeliveryFormat>();
	for (const [path, entry] of entries) {
		const delivery = deliveryForEditor(path, entry, editor);
		if (delivery.kind === "omitted") {
			continue;
		}
		const format = delivery.format;
		if (entry.kind === "file") {
			modes.set(path, entry.mode);
			destinations.set(path, delivery.destination);
			if (format !== undefined && format !== "verbatim") {
				formats.set(path, format);
			}
			continue;
		}
		for (const relativePath of enumerated.get(path) ?? []) {
			if (excludedFromDistribution(relativePath)) {
				continue;
			}
			modes.set(path + relativePath, entry.mode);
			destinations.set(path + relativePath, delivery.destination + relativePath);
		}
	}
	return { modes, destinations, formats };
}

/** The registry record covering one path, with a root's relative path when it is one. */
function coveringRecord(
	source: string,
	entries: ReadonlyMap<string, ClearanceEntry>,
): { readonly record: ClearanceEntry; readonly relative: string | null } | null {
	for (const [path, record] of entries) {
		if (record.kind === "file") {
			if (path === source) {
				return { record, relative: null };
			}
			continue;
		}
		if (!source.startsWith(path) || source.length === path.length) {
			continue;
		}
		const relative = source.slice(path.length);
		if (relative.split("/").includes("..")) {
			continue;
		}
		return { record, relative };
	}
	return null;
}

/**
 * The unit the registry declares for one source path, or `null` when no record
 * covers it.
 */
export function unitOf(source: string, entries: ReadonlyMap<string, ClearanceEntry>): DistributionUnit | null {
	return coveringRecord(source, entries)?.record.unit ?? null;
}

/**
 * Whether the selected units distribute one source path.
 *
 * The baseline always travels: a selection narrows the optional units a
 * destination receives, never the content it needs to run. A source no record
 * covers is not distributed by any selection, so a selection can never widen
 * what the registry clears.
 */
export function withinSelectedUnits(
	source: string,
	entries: ReadonlyMap<string, ClearanceEntry>,
	units: readonly DistributionUnit[],
): boolean {
	const unit = unitOf(source, entries);
	return unit !== null && (unit === BASELINE_UNIT || units.includes(unit));
}

/** The path components that never hold distribution content. */
const EXCLUDED_PATH_COMPONENTS: ReadonlySet<string> = new Set(["__pycache__", "node_modules", ".git"]);

/**
 * The paths a distribution set never contains.
 *
 * This is the whole exclusion rule, stated once over a root-relative POSIX path:
 * any component named `__pycache__`, `node_modules` or `.git`, or a `.pyc`
 * suffix. It is also the decision the layout adapter applies while enumerating,
 * so a second layout implementation is bound by the same rule rather than by its
 * own list. A bare entry name is a one-component relative path, so the same
 * predicate decides both a directory name during the walk and a file's relative
 * path.
 */
export function excludedFromDistribution(relativePath: string): boolean {
	if (relativePath.endsWith(".pyc")) {
		return true;
	}
	return relativePath.split("/").some((component) => EXCLUDED_PATH_COMPONENTS.has(component));
}
