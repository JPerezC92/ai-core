/**
 * Domain rules: destination, editor and unit selection.
 *
 * Pure per scripts-shape P1. The rules deciding which destination and editor a
 * run will act on live here so a wrong guess is impossible by construction.
 */

import { SUPPORTED_EDITORS, type SupportedEditor } from "#domain/constants.ts";
import { fail, succeed, type Result } from "#domain/failures.ts";
import { BASELINE_UNIT, type DistributionUnit, SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import type { SavedSelection } from "#domain/ports/selection-store.ts";

/**
 * Report whether an editor identifier names an implemented distribution target.
 *
 * The single owner of that validity rule, so no adapter re-decides it.
 */
export function isSupportedEditor(value: string): value is SupportedEditor {
	return (SUPPORTED_EDITORS as readonly string[]).includes(value);
}

/**
 * Decide which editor the destination gets.
 *
 * An explicit editor always wins. Without one, a saved editor applies only to the
 * same destination; a destination the operator never configured must state its
 * editor, because the CLI will not guess an editor for an existing project.
 */
export function resolveDestinationEditor(
	requestedEditor: SupportedEditor | undefined,
	saved: SavedSelection | undefined,
	destination: string,
	destinationIsBound: boolean,
): Result<SupportedEditor> {
	if (requestedEditor !== undefined) {
		return succeed(requestedEditor);
	}
	if (saved !== undefined && saved.target === destination) {
		return succeed(saved.editor);
	}
	const reason = destinationIsBound
		? "no editor was supplied for this run of an enrolled destination"
		: "this destination has no recorded editor yet";
	return fail({ code: "unknown-editor", destinationIsBound, message: `cannot choose an editor: ${reason}.` });
}

/**
 * Decide the destination path for the run.
 *
 * Only an explicit target or the saved destination is acceptable; there is no
 * implicit current-directory destination, so a run can never enroll the checkout
 * by accident.
 */
export function resolveDestinationPath(
	requestedTarget: string | undefined,
	saved: SavedSelection | undefined,
): Result<string> {
	if (requestedTarget !== undefined) {
		return succeed(requestedTarget);
	}
	if (saved !== undefined) {
		return succeed(saved.target);
	}
	return fail({ code: "unavailable-configuration", message: "no destination selected." });
}

/**
 * Report whether this run should persist a new selection.
 *
 * A run establishes a selection only when the operator stated it explicitly, so a
 * run that merely reused the saved values never rewrites them.
 */
export function selectionToSave(
	requestedTarget: string | undefined,
	explicitEditor: SupportedEditor | undefined,
	destination: string,
	editor: SupportedEditor,
): SavedSelection | undefined {
	if (requestedTarget === undefined && explicitEditor === undefined) {
		return undefined;
	}
	return { target: destination, editor };
}

/**
 * Resolve the requested editor.
 *
 * A named editor the engine does not implement is refused by name; the CLI never
 * substitutes one editor for a requested another.
 */
export function resolveEditor(requested: string): Result<SupportedEditor> {
	if (isSupportedEditor(requested)) {
		return succeed(requested);
	}
	return fail({
		code: "unsupported-editor",
		editor: requested,
		message: `unknown editor "${requested}". Supported: ${SUPPORTED_EDITORS.join(", ")}.`,
	});
}

/**
 * Resolve the units an operator selected.
 *
 * An absent selection answers `undefined`, which leaves the destination's
 * recorded choice in force. The baseline is the one unit a selection cannot
 * make: it always travels, so naming it is refused rather than silently
 * accepted. A repeated unit is one choice, not an error, because the option is
 * repeatable and nothing about it is ambiguous.
 */
export function resolveUnits(requested: readonly string[]): Result<readonly DistributionUnit[] | undefined> {
	if (requested.length === 0) {
		return succeed(undefined);
	}
	const units: DistributionUnit[] = [];
	for (const value of requested) {
		if (value === BASELINE_UNIT) {
			return fail({
				code: "invalid-unit",
				message:
					`"${BASELINE_UNIT}" is not selectable; it always travels. ` +
					`Selectable units: ${SELECTABLE_UNITS.join(", ")}.`,
			});
		}
		const unit = SELECTABLE_UNITS.find((candidate) => candidate === value);
		if (unit === undefined) {
			return fail({
				code: "invalid-unit",
				message: `unknown unit "${value}". Selectable units: ${SELECTABLE_UNITS.join(", ")}.`,
			});
		}
		if (!units.includes(unit)) {
			units.push(unit);
		}
	}
	return succeed(units);
}
