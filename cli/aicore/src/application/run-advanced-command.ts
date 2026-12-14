/**
 * Application operation: run one advanced synchronization command.
 *
 * This is the CLI's command router: it owns the argument-validity policy for the
 * advanced command line — an editor the profiles do not implement — and, once
 * the arguments are accepted, dispatches to the operation that performs the
 * command. Collaborators are injected through the
 * constructor (architecture contract C3), and the returned value is the
 * dispatched operation's own domain result: no exit status, no operator copy, no
 * stream writing (C6, P2).
 */

import type { SynchronizationRequest } from "#application/synchronization/requests.ts";
import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import { EDITOR_PROFILES, isEditorProfile } from "#domain/synchronization/editor-profile.ts";
import { failed, invalid, type OperationOutcome } from "#domain/synchronization/failures.ts";
import { resolveUnits } from "#domain/rules/invocation.ts";

/** The operations one advanced command can dispatch to. */
export type AdvancedCommandDependencies = {
	readonly check: VerifyDestinations;
	readonly synchronize: SynchronizeDistribution;
};

/** What one advanced command was asked to do, and the arguments it was given. */
export type AdvancedRequest = {
	readonly command: "check" | "apply" | "init";
	/** The typed request the command runs once its arguments are accepted. */
	readonly request: SynchronizationRequest;
	/** The editor the operator named, before the profile contract is applied. */
	readonly requestedEditor: string | undefined;
	/** The units the operator named, before they are validated. */
	readonly requestedUnits: readonly string[];
};

export class RunAdvancedCommand {
	readonly #operations: AdvancedCommandDependencies;

	constructor(operations: AdvancedCommandDependencies) {
		this.#operations = operations;
	}

	async execute(request: AdvancedRequest): Promise<OperationOutcome> {
		const units = resolveUnits(request.requestedUnits);
		if (!units.ok) {
			return failed(invalid(units.failure.message));
		}
		const rejected = validateEditor(request);
		if (rejected !== null) {
			return rejected;
		}

		const typed: SynchronizationRequest =
			units.value === undefined ? request.request : { ...request.request, units: units.value };

		switch (request.command) {
			case "check":
				return this.#operations.check.execute(typed);
			case "apply":
			case "init":
				return this.#operations.synchronize.execute({
					bindingsPath: typed.bindingsPath,
					sourceRoot: typed.sourceRoot,
					destinationRoot: typed.destinationRoot,
					editor: typed.editor,
					...(typed.units === undefined ? {} : { units: typed.units }),
				});
		}
	}
}

/**
 * Validate the editor argument before a command starts.
 *
 * An editor the profiles do not implement is an argument error: it is reported
 * as invalid input and touches nothing. The unit selection is validated by the
 * domain rule that owns it.
 */
function validateEditor(request: AdvancedRequest): OperationOutcome | null {
	const editor = request.requestedEditor;
	if (editor !== undefined && !isEditorProfile(editor)) {
		return failed(
			invalid(`argument --editor: unknown editor '${editor}' (supported: ${EDITOR_PROFILES.join(", ")})`),
		);
	}
	return null;
}
