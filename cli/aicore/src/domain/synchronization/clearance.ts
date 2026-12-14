/**
 * The clearance registry: its schema, the unit each record declares, and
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

import {
	BASELINE_UNIT,
	BINDING_MODES,
	type BindingMode,
	CLEARANCE_SCHEMA,
	DISTRIBUTION_UNITS,
	type DistributionUnit,
	MODE_MERGE,
} from "./constants.ts";
import {
	EDITOR_PROFILES,
	type DeliveryFormat,
	type EditorDelivery,
	type EditorProfile,
	isDeliveryFormat,
	isEditorProfile,
} from "./editor-profile.ts";
import { isSafeRelativePath } from "./paths.ts";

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

/** A parsed registry, or the reason it is unreadable. */
export type ClearanceParse =
	| { readonly ok: true; readonly entries: ReadonlyMap<string, ClearanceEntry> }
	| { readonly ok: false; readonly reason: string };

/** What one editor receives from the whole cleared set. */
export type ClearanceExpansion = {
	/** The distribution mode of every source this editor receives. */
	readonly modes: ReadonlyMap<string, BindingMode>;
	/** The destination path of every source this editor receives. */
	readonly destinations: ReadonlyMap<string, string>;
	/** The framing each destination receives; a source absent here is verbatim. */
	readonly formats: ReadonlyMap<string, DeliveryFormat>;
};

const RECORD_FIELDS: ReadonlySet<string> = new Set(["mode", "unit", "editors", "omit_mcp_servers"]);
const DIRECTORY_ROOT_FIELDS: ReadonlySet<string> = new Set(["mode", "unit", "editors"]);
const DOCUMENT_FIELDS: ReadonlySet<string> = new Set(["schema", "cleared"]);

/**
 * Validate a parsed clearance registry.
 *
 * Only the current schema label is accepted; there is no legacy or migration
 * path. Every unknown field, invalid mode, unsafe path or second root role is
 * reported as unreadable, so a partially understood registry is never used to
 * decide what ships.
 */
export function parseClearanceDocument(data: unknown): ClearanceParse {
	if (!isRecord(data)) {
		return { ok: false, reason: "clearance document must be a JSON object" };
	}
	const schema = data["schema"];
	if (typeof schema !== "number" || !Number.isInteger(schema)) {
		return { ok: false, reason: `clearance schema must be an integer: ${String(schema)}` };
	}
	if (schema !== CLEARANCE_SCHEMA) {
		return {
			ok: false,
			reason: `unsupported clearance schema: ${String(schema)} (expected ${String(CLEARANCE_SCHEMA)})`,
		};
	}
	const unknownDocumentField = Object.keys(data).find((key) => !DOCUMENT_FIELDS.has(key));
	if (unknownDocumentField !== undefined) {
		return { ok: false, reason: `clearance document has unknown fields: ${unknownDocumentField}` };
	}
	const rawCleared = data["cleared"];
	if (!isRecord(rawCleared)) {
		return { ok: false, reason: "clearance 'cleared' must be a path-keyed JSON object" };
	}

	const entries = new Map<string, ClearanceEntry>();
	for (const [path, rawRecord] of Object.entries(rawCleared)) {
		const parsed = path.endsWith("/") ? readDirectoryRoot(path, rawRecord) : readRecord(path, rawRecord);
		if (typeof parsed === "string") {
			return { ok: false, reason: parsed };
		}
		entries.set(path, parsed);
	}
	return { ok: true, entries };
}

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
 * The mode the registry declares for one source path, whether or not the source
 * tree still holds that file.
 *
 * Expansion answers only for files it enumerated, so it cannot classify a source
 * that was deleted upstream. This lookup answers for the path itself: a file row
 * answers directly, and a directory root answers with its default mode. A path
 * no record covers has no declared mode.
 */
export function declaredModeFor(source: string, entries: ReadonlyMap<string, ClearanceEntry>): BindingMode | null {
	const covering = coveringRecord(source, entries);
	if (covering === null) {
		return null;
	}
	if (covering.record.kind === "file") {
		return covering.record.mode;
	}
	return covering.record.mode;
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

/**
 * Whether the registry still covers a path, and whether it still delivers it to
 * this editor.
 *
 * `null` means no record covers the path at all, which is unresolved rather than
 * either answer: an absent record is not a withdrawal.
 */
export function deliveryDeclaredFor(
	source: string,
	entries: ReadonlyMap<string, ClearanceEntry>,
	editor: EditorProfile,
): "delivered" | "omitted" | null {
	const covering = coveringRecord(source, entries);
	if (covering === null) {
		return null;
	}
	const declared = covering.record.editors?.get(editor);
	return declared?.kind === "omitted" ? "omitted" : "delivered";
}

function readRecord(path: string, rawRecord: unknown): ClearanceRecord | string {
	if (!isSafeRelativePath(path)) {
		return `cleared path is not a safe relative path: ${path}`;
	}
	if (!isRecord(rawRecord)) {
		return `cleared record for ${path} must be a JSON object`;
	}
	const unknown = Object.keys(rawRecord).find((key) => !RECORD_FIELDS.has(key));
	if (unknown !== undefined) {
		return `cleared record for ${path} has an unknown field: ${unknown}`;
	}
	const mode = BINDING_MODES.find((candidate) => candidate === rawRecord["mode"]);
	if (mode === undefined) {
		return `cleared record for ${path} requires mode in ${BINDING_MODES.join(", ")}`;
	}
	const unit = readUnit(rawRecord["unit"], path);
	if ("reason" in unit) {
		return unit.reason;
	}
	const editors = readEditors(rawRecord["editors"], path, false);
	if (typeof editors === "string") {
		return editors;
	}
	const omitMcpServers = readOmitMcpServers(rawRecord["omit_mcp_servers"], path, mode);
	if (typeof omitMcpServers === "string") {
		return omitMcpServers;
	}
	return {
		kind: "file",
		mode,
		unit: unit.value,
		editors,
		omitMcpServers,
	};
}

function readOmitMcpServers(raw: unknown, path: string, mode: BindingMode): readonly string[] | string {
	if (raw === undefined) {
		return [];
	}
	if (mode !== MODE_MERGE) {
		return `cleared record for ${path} may name omit_mcp_servers only in merge mode`;
	}
	if (!Array.isArray(raw) || raw.some((item) => typeof item !== "string" || item === "")) {
		return `cleared record for ${path} has an invalid omit_mcp_servers list`;
	}
	return raw as string[];
}

/**
 * Read a record's required distribution unit.
 *
 * The unit has no default: a source that enters the registry must decide which
 * part of the distribution it belongs to, because an unstated unit would make a
 * narrowed selection ship or omit it by accident. The result is a record rather
 * than a bare value because every unit name is itself a string, so a caller
 * could not tell a valid answer from a diagnostic.
 */
type UnitRead = { readonly value: DistributionUnit } | { readonly reason: string };

function readUnit(raw: unknown, path: string): UnitRead {
	const unit = DISTRIBUTION_UNITS.find((candidate) => candidate === raw);
	if (unit === undefined) {
		const shown = raw === undefined ? "no unit" : `an unknown unit: ${JSON.stringify(raw)}`;
		return {
			reason: `cleared record for ${path} declares ${shown}; requires unit in ${DISTRIBUTION_UNITS.join(", ")}`,
		};
	}
	return { value: unit };
}

function readDirectoryRoot(path: string, rawRecord: unknown): ClearanceDirectoryRoot | string {
	if (!path.endsWith("/") || !isSafeRelativePath(path.slice(0, -1))) {
		return `directory-root key is not a safe relative directory path: ${path}`;
	}
	if (!isRecord(rawRecord)) {
		return `cleared record for ${path} must be a JSON object`;
	}
	const unknown = Object.keys(rawRecord).find((key) => !DIRECTORY_ROOT_FIELDS.has(key));
	if (unknown !== undefined) {
		return `cleared record for ${path} has an unknown field: ${unknown}`;
	}
	const mode = BINDING_MODES.find((candidate) => candidate === rawRecord["mode"]);
	if (mode === undefined) {
		return `cleared record for ${path} requires mode in ${BINDING_MODES.join(", ")}`;
	}
	const unit = readUnit(rawRecord["unit"], path);
	if ("reason" in unit) {
		return unit.reason;
	}
	const editors = readEditors(rawRecord["editors"], path, true);
	if (typeof editors === "string") {
		return editors;
	}
	return { kind: "directory-root", mode, unit: unit.value, editors };
}

/**
 * Read a record's per-editor destination behaviour.
 *
 * An absent map means the record reaches every editor at its own path. A present
 * map names every editor explicitly, so adding an editor to the closed set
 * forces a decision here instead of silently reusing the previous behaviour.
 */
function readEditors(
	rawEditors: unknown,
	path: string,
	directoryRoot: boolean,
): ReadonlyMap<EditorProfile, EditorDelivery> | null | string {
	if (rawEditors === undefined) {
		return null;
	}
	if (!isRecord(rawEditors)) {
		return `cleared record for ${path} has an invalid editors map`;
	}
	const deliveries = new Map<EditorProfile, EditorDelivery>();
	for (const [editor, rawDelivery] of Object.entries(rawEditors)) {
		if (!isEditorProfile(editor)) {
			return `cleared record for ${path} names an unknown editor: ${editor}`;
		}
		const parsed = readDelivery(rawDelivery, path, editor, directoryRoot);
		if (typeof parsed === "string") {
			return parsed;
		}
		deliveries.set(editor, parsed);
	}
	const missing = EDITOR_PROFILES.filter((editor) => !deliveries.has(editor));
	if (missing.length > 0) {
		return `cleared record for ${path} does not name every editor: ${missing.join(", ")}`;
	}
	return deliveries;
}

/**
 * Read one editor's delivery of a cleared record.
 *
 * A record either names the destination that editor receives, or says that the
 * editor does not receive it at all. Both at once, or neither, is a malformed
 * declaration rather than a choice.
 */
function readDelivery(
	rawDelivery: unknown,
	path: string,
	editor: EditorProfile,
	directoryRoot: boolean,
): EditorDelivery | string {
	if (!isRecord(rawDelivery)) {
		return `cleared record for ${path} has an invalid ${editor} delivery`;
	}
	const unknown = Object.keys(rawDelivery).find(
		(key) => key !== "destination" && key !== "omitted" && key !== "format",
	);
	if (unknown !== undefined) {
		return `cleared record for ${path} has an unknown ${editor} delivery field: ${unknown}`;
	}
	const omitted = rawDelivery["omitted"];
	const destination = rawDelivery["destination"];
	const format = rawDelivery["format"];
	if (format !== undefined && (typeof format !== "string" || !isDeliveryFormat(format))) {
		const shown = typeof format === "string" ? format : JSON.stringify(format);
		return `cleared record for ${path} declares an unknown ${editor} delivery format: ${shown}`;
	}
	if (format === "cursor-rule" && directoryRoot) {
		return `cleared record for ${path} declares a directory root that cannot carry a ${editor} rule format`;
	}
	if (omitted !== undefined && destination !== undefined) {
		return `cleared record for ${path} declares both a destination and an omission for ${editor}`;
	}
	if (omitted !== undefined) {
		if (omitted !== true) {
			return `cleared record for ${path} declares a non-true omission for ${editor}`;
		}
		if (format !== undefined) {
			return `cleared record for ${path} declares a format for an omitted ${editor} delivery`;
		}
		return { kind: "omitted" };
	}
	if (typeof destination !== "string") {
		return `cleared record for ${path} declares no destination for ${editor}`;
	}
	if (directoryRoot) {
		if (!destination.endsWith("/") || !isSafeRelativePath(destination.slice(0, -1))) {
			return `cleared record for ${path} declares an unsafe ${editor} directory destination: ${destination}`;
		}
		return { kind: "delivered", destination };
	}
	if (!isSafeRelativePath(destination)) {
		return `cleared record for ${path} declares an unsafe ${editor} destination: ${destination}`;
	}
	return format === "cursor-rule"
		? { kind: "delivered", destination, format: "cursor-rule" }
		: { kind: "delivered", destination };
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

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
