/**
 * What the clearance registry declares, and the rules that admit it.
 *
 * A declaration holds the registry's values as written. `malformed` carries the
 * reader's complaint about a record's shape, so it is reported in the same order
 * as the rules: the path first, then the record.
 */

import type { ClearanceDirectoryRoot, ClearanceEntry, ClearanceRecord } from "./clearance.ts";
import { BINDING_MODES, type BindingMode, DISTRIBUTION_UNITS, type DistributionUnit, MODE_MERGE } from "./constants.ts";
import {
	EDITOR_PROFILES,
	type EditorDelivery,
	type EditorProfile,
	isDeliveryFormat,
	isEditorProfile,
} from "./editor-profile.ts";
import { isSafeRelativePath } from "./paths.ts";

/** One editor's declared delivery of a record. */
export type DeliveryDeclaration = {
	readonly editor: string;
	readonly malformed: string | null;
	readonly destination: unknown;
	readonly omitted: unknown;
	readonly format: unknown;
};

/** One declared registry record, keyed by its cleared path. */
export type ClearanceDeclaration = {
	readonly path: string;
	readonly malformed: string | null;
	readonly mode: unknown;
	readonly unit: unknown;
	/** `undefined` when the record names no editors; `"invalid"` when the value is not a map. */
	readonly editors: readonly DeliveryDeclaration[] | "invalid" | undefined;
	readonly omitMcpServers: unknown;
};

/** The admitted registry, or the reason it is refused. */
export type ClearanceAdmission =
	| { readonly ok: true; readonly entries: ReadonlyMap<string, ClearanceEntry> }
	| { readonly ok: false; readonly reason: string };

/**
 * Admit a declared registry.
 *
 * Every invalid mode, unsafe path or second root role refuses the whole
 * registry, so a partially understood one is never used to decide what ships.
 */
export function admitClearance(declarations: readonly ClearanceDeclaration[]): ClearanceAdmission {
	const entries = new Map<string, ClearanceEntry>();
	for (const declaration of declarations) {
		const admitted = declaration.path.endsWith("/") ? admitDirectoryRoot(declaration) : admitRecord(declaration);
		if (typeof admitted === "string") {
			return { ok: false, reason: admitted };
		}
		entries.set(declaration.path, admitted);
	}
	return { ok: true, entries };
}

function admitRecord(declaration: ClearanceDeclaration): ClearanceRecord | string {
	const { path } = declaration;
	if (!isSafeRelativePath(path)) {
		return `cleared path is not a safe relative path: ${path}`;
	}
	if (declaration.malformed !== null) {
		return declaration.malformed;
	}
	const mode = BINDING_MODES.find((candidate) => candidate === declaration.mode);
	if (mode === undefined) {
		return `cleared record for ${path} requires mode in ${BINDING_MODES.join(", ")}`;
	}
	const unit = admitUnit(declaration.unit, path);
	if ("reason" in unit) {
		return unit.reason;
	}
	const editors = admitEditors(declaration.editors, path, false);
	if (typeof editors === "string") {
		return editors;
	}
	const omitMcpServers = admitOmitMcpServers(declaration.omitMcpServers, path, mode);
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

function admitOmitMcpServers(raw: unknown, path: string, mode: BindingMode): readonly string[] | string {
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
type UnitAdmission = { readonly value: DistributionUnit } | { readonly reason: string };

function admitUnit(raw: unknown, path: string): UnitAdmission {
	const unit = DISTRIBUTION_UNITS.find((candidate) => candidate === raw);
	if (unit === undefined) {
		const shown = raw === undefined ? "no unit" : `an unknown unit: ${JSON.stringify(raw)}`;
		return {
			reason: `cleared record for ${path} declares ${shown}; requires unit in ${DISTRIBUTION_UNITS.join(", ")}`,
		};
	}
	return { value: unit };
}

function admitDirectoryRoot(declaration: ClearanceDeclaration): ClearanceDirectoryRoot | string {
	const { path } = declaration;
	if (!isSafeRelativePath(path.slice(0, -1))) {
		return `directory-root key is not a safe relative directory path: ${path}`;
	}
	if (declaration.malformed !== null) {
		return declaration.malformed;
	}
	const mode = BINDING_MODES.find((candidate) => candidate === declaration.mode);
	if (mode === undefined) {
		return `cleared record for ${path} requires mode in ${BINDING_MODES.join(", ")}`;
	}
	const unit = admitUnit(declaration.unit, path);
	if ("reason" in unit) {
		return unit.reason;
	}
	const editors = admitEditors(declaration.editors, path, true);
	if (typeof editors === "string") {
		return editors;
	}
	return { kind: "directory-root", mode, unit: unit.value, editors };
}

/**
 * Admit a record's per-editor destination behaviour.
 *
 * An absent map means the record reaches every editor at its own path. A present
 * map names every editor explicitly, so adding an editor to the closed set
 * forces a decision here instead of silently reusing the previous behaviour.
 */
function admitEditors(
	declared: ClearanceDeclaration["editors"],
	path: string,
	directoryRoot: boolean,
): ReadonlyMap<EditorProfile, EditorDelivery> | null | string {
	if (declared === undefined) {
		return null;
	}
	if (declared === "invalid") {
		return `cleared record for ${path} has an invalid editors map`;
	}
	const deliveries = new Map<EditorProfile, EditorDelivery>();
	for (const delivery of declared) {
		const { editor } = delivery;
		if (!isEditorProfile(editor)) {
			return `cleared record for ${path} names an unknown editor: ${editor}`;
		}
		const admitted = admitDelivery(delivery, path, editor, directoryRoot);
		if (typeof admitted === "string") {
			return admitted;
		}
		deliveries.set(editor, admitted);
	}
	const missing = EDITOR_PROFILES.filter((editor) => !deliveries.has(editor));
	if (missing.length > 0) {
		return `cleared record for ${path} does not name every editor: ${missing.join(", ")}`;
	}
	return deliveries;
}

/**
 * Admit one editor's delivery of a cleared record.
 *
 * A record either names the destination that editor receives, or says that the
 * editor does not receive it at all. Both at once, or neither, is a malformed
 * declaration rather than a choice.
 */
function admitDelivery(
	delivery: DeliveryDeclaration,
	path: string,
	editor: EditorProfile,
	directoryRoot: boolean,
): EditorDelivery | string {
	if (delivery.malformed !== null) {
		return delivery.malformed;
	}
	const { omitted, destination, format } = delivery;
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
