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
import { succeed, type Result } from "#domain/failures.ts";
import type { CommandName } from "#domain/synchronization/constants.ts";
import type { OperationOutcome } from "#domain/synchronization/failures.ts";
import { resolveEditor, resolveUnits } from "#domain/rules/selection.ts";

/** The operations one advanced command can dispatch to. */
export type AdvancedCommandDependencies = {
	readonly check: VerifyDestinations;
	readonly synchronize: SynchronizeDistribution;
};

/** What one advanced command was asked to do, and the arguments it was given. */
export type AdvancedRequest = {
	readonly command: CommandName;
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

	async execute(request: AdvancedRequest): Promise<Result<OperationOutcome>> {
		const units = resolveUnits(request.requestedUnits);
		if (!units.ok) {
			return units;
		}
		// An editor the profiles do not implement is refused before anything is touched.
		if (request.requestedEditor !== undefined) {
			const editor = resolveEditor(request.requestedEditor);
			if (!editor.ok) {
				return editor;
			}
		}

		const typed: SynchronizationRequest =
			units.value === undefined ? request.request : { ...request.request, units: units.value };

		switch (request.command) {
			case "check":
				return succeed(await this.#operations.check.execute(typed));
			case "apply":
			case "init":
				return succeed(
					await this.#operations.synchronize.execute({
						bindingsPath: typed.bindingsPath,
						sourceRoot: typed.sourceRoot,
						destinationRoot: typed.destinationRoot,
						editor: typed.editor,
						...(typed.units === undefined ? {} : { units: typed.units }),
					}),
				);
		}
	}
}
