/**
 * Infrastructure: mapping parsed registry data to cleared entries.
 */

import type { ClearanceDirectoryRoot, ClearanceEntry, ClearanceRecord } from "#domain/synchronization/clearance.ts";
import {
	BINDING_MODES,
	type BindingMode,
	CLEARANCE_SCHEMA,
	DISTRIBUTION_UNITS,
	type DistributionUnit,
	MODE_MERGE,
} from "#domain/synchronization/constants.ts";
import {
	EDITOR_PROFILES,
	type EditorDelivery,
	type EditorProfile,
	isDeliveryFormat,
	isEditorProfile,
} from "#domain/synchronization/editor-profile.ts";
import { isSafeRelativePath } from "#domain/synchronization/paths.ts";

import { isRecord } from "./is-record.ts";

/** A parsed registry, or the reason it is unreadable. */
export type ClearanceParse =
	| { readonly ok: true; readonly entries: ReadonlyMap<string, ClearanceEntry> }
	| { readonly ok: false; readonly reason: string };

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
