/**
 * Infrastructure: mapping between parsed bindings data and the bindings document.
 *
 * The document's *schema* is the contract's; its YAML spelling is not, so this
 * module sees plain parsed data. Only the shape is judged here; which values are
 * acceptable is the domain's rule.
 */

import type { BindingsDeclaration, BindingsDocument } from "#domain/synchronization/bindings.ts";
import { type DistributionUnit, SCHEMA_VERSION, SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";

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
 * Map a parsed bindings document to what it declares.
 *
 * `null` reports another schema label or a shape the schema does not allow.
 */
export function mapBindingsDocument(data: unknown): BindingsDeclaration | null {
	if (!isRecord(data) || data["schema"] !== SCHEMA_VERSION) {
		return null;
	}
	const rawBindings = data["bindings"];
	if (!Array.isArray(rawBindings) || !rawBindings.every(isRecord)) {
		return null;
	}
	return {
		editor: data["editor"],
		exclude: data["exclude"],
		units: data["units"],
		bindings: rawBindings.map((entry) => ({
			source: entry["source"],
			destinations: entry["destinations"],
			mode: entry["mode"],
		})),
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
