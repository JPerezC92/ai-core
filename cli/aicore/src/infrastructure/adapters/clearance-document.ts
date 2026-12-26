/**
 * Infrastructure: mapping parsed registry data to what it declares.
 *
 * Only the document's shape is judged here; which declarations are acceptable is
 * the domain's rule.
 */

import type { ClearanceDeclaration, DeliveryDeclaration } from "#domain/synchronization/clearance-declaration.ts";
import { CLEARANCE_SCHEMA } from "#domain/synchronization/constants.ts";

import { isRecord } from "./is-record.ts";

/** A mapped registry, or the reason its shape is unreadable. */
export type ClearanceMapping =
	| { readonly ok: true; readonly declarations: readonly ClearanceDeclaration[] }
	| { readonly ok: false; readonly reason: string };

const RECORD_FIELDS: ReadonlySet<string> = new Set(["mode", "unit", "editors", "omit_mcp_servers"]);
const DIRECTORY_ROOT_FIELDS: ReadonlySet<string> = new Set(["mode", "unit", "editors"]);
const DELIVERY_FIELDS: ReadonlySet<string> = new Set(["destination", "omitted", "format"]);
const DOCUMENT_FIELDS: ReadonlySet<string> = new Set(["schema", "cleared"]);

/**
 * Map a parsed clearance registry.
 *
 * Only the current schema label is accepted; there is no legacy or migration
 * path.
 */
export function mapClearanceDocument(data: unknown): ClearanceMapping {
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

	return {
		ok: true,
		declarations: Object.entries(rawCleared).map(([path, rawRecord]) => mapRecord(path, rawRecord)),
	};
}

function mapRecord(path: string, rawRecord: unknown): ClearanceDeclaration {
	const empty = { path, mode: undefined, unit: undefined, editors: undefined, omitMcpServers: undefined };
	if (!isRecord(rawRecord)) {
		return { ...empty, malformed: `cleared record for ${path} must be a JSON object` };
	}
	const fields = path.endsWith("/") ? DIRECTORY_ROOT_FIELDS : RECORD_FIELDS;
	const unknown = Object.keys(rawRecord).find((key) => !fields.has(key));
	if (unknown !== undefined) {
		return { ...empty, malformed: `cleared record for ${path} has an unknown field: ${unknown}` };
	}
	return {
		path,
		malformed: null,
		mode: rawRecord["mode"],
		unit: rawRecord["unit"],
		editors: mapEditors(rawRecord["editors"], path),
		omitMcpServers: rawRecord["omit_mcp_servers"],
	};
}

function mapEditors(rawEditors: unknown, path: string): ClearanceDeclaration["editors"] {
	if (rawEditors === undefined) {
		return undefined;
	}
	if (!isRecord(rawEditors)) {
		return "invalid";
	}
	return Object.entries(rawEditors).map(([editor, rawDelivery]) => mapDelivery(path, editor, rawDelivery));
}

function mapDelivery(path: string, editor: string, rawDelivery: unknown): DeliveryDeclaration {
	const empty = { editor, destination: undefined, omitted: undefined, format: undefined };
	if (!isRecord(rawDelivery)) {
		return { ...empty, malformed: `cleared record for ${path} has an invalid ${editor} delivery` };
	}
	const unknown = Object.keys(rawDelivery).find((key) => !DELIVERY_FIELDS.has(key));
	if (unknown !== undefined) {
		return {
			...empty,
			malformed: `cleared record for ${path} has an unknown ${editor} delivery field: ${unknown}`,
		};
	}
	return {
		editor,
		malformed: null,
		destination: rawDelivery["destination"],
		omitted: rawDelivery["omitted"],
		format: rawDelivery["format"],
	};
}
