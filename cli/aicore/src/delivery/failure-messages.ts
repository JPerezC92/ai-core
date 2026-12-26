/**
 * Delivery: the operator copy of a domain failure, in the command line's own syntax.
 */

import type { Failure } from "#domain/failures.ts";
import { SUPPORTED_EDITORS } from "#domain/constants.ts";

/** The diagnostic a `sync` run writes for a failure. */
export function syncFailureMessage(failure: Failure): string {
	switch (failure.code) {
		case "invalid-unit":
			return `argument --unit: ${failure.message}`;
		case "unavailable-configuration":
			return `${failure.message} Run once with --target <destination-path>; later runs reuse the saved selection.`;
		case "unknown-editor": {
			const hint = failure.destinationIsBound
				? "no editor was supplied for this run; repeat the run with the editor this " +
					"destination is enrolled for, or with --editor"
				: "this destination has no recorded editor yet";
			return `cannot choose an editor: ${hint}. Pass --editor explicitly; the CLI never infers an editor for a project.`;
		}
		case "unsupported-editor":
		case "invalid-destination":
			return failure.message;
	}
}

/** The diagnostic an advanced command writes for a failure. */
export function advancedFailureMessage(failure: Failure): string {
	if (failure.code === "unsupported-editor") {
		return `argument --editor: unknown editor '${failure.editor}' (supported: ${SUPPORTED_EDITORS.join(", ")})`;
	}
	return syncFailureMessage(failure);
}
