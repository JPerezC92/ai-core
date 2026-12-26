/**
 * Application operation: synchronize one destination.
 *
 * One business operation, one `execute()`, collaborators injected through the
 * constructor (architecture contract C3). It returns a typed domain result or a
 * typed failure and performs no delivery: no exit status, no operator copy, no
 * stream writing (C6, P2).
 *
 * The write and the verification are other application operations, called with
 * typed request records: no command line is fabricated for a second module to
 * parse back (C4).
 */

import type { SynchronizationRequest } from "#application/synchronization/requests.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import { BINDINGS_RELATIVE_PATH, type SupportedEditor } from "#domain/constants.ts";
import { fail, succeed, type Result } from "#domain/failures.ts";
import type { SynchronizeOutcome } from "#domain/outcomes.ts";
import type { FilesystemProbe } from "#domain/ports/filesystem-probe.ts";
import type { SelectionStore } from "#domain/ports/selection-store.ts";
import type { OperationOutcome } from "#domain/synchronization/failures.ts";
import { isWithin } from "#domain/synchronization/write-targets.ts";
import {
	resolveDestinationEditor,
	resolveDestinationPath,
	resolveEditor,
	resolveUnits,
	selectionToSave,
} from "#domain/rules/selection.ts";
import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";

export type SynchronizeRequest = {
	readonly target: string | undefined;
	readonly editor: string | undefined;
	/** The units the operator named; empty or absent keeps the recorded choice. */
	readonly units?: readonly string[];
};

export type SynchronizeDependencies = {
	readonly checkoutRoot: string;
	readonly check: VerifyDestinations;
	readonly synchronize: SynchronizeDistribution;
	readonly files: FilesystemProbe;
	readonly selections: SelectionStore;
};

export class SynchronizeDestination {
	readonly #dependencies: SynchronizeDependencies;

	constructor(dependencies: SynchronizeDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: SynchronizeRequest): Promise<Result<SynchronizeOutcome>> {
		const { check, synchronize, files, selections, checkoutRoot } = this.#dependencies;

		// Editor syntax is resolved before any filesystem question, so an
		// unsupported editor is reported even when the destination is unset.
		const requestedEditorResult = this.#resolveRequestedEditor(request.editor);
		if (!requestedEditorResult.ok) {
			return requestedEditorResult;
		}
		const requestedEditor = requestedEditorResult.value;

		const requestedUnitsResult = resolveUnits(request.units ?? []);
		if (!requestedUnitsResult.ok) {
			return requestedUnitsResult;
		}
		const requestedUnits = requestedUnitsResult.value;

		const saved = await selections.read();

		const destinationResult = resolveDestinationPath(request.target, saved);
		if (!destinationResult.ok) {
			return destinationResult;
		}
		const destination = files.resolve(destinationResult.value);

		if (!(await files.isDirectory(destination))) {
			return fail({
				code: "invalid-destination",
				message: `destination is not a directory: ${destination}. Nothing was written.`,
			});
		}
		if (isWithin(destination, checkoutRoot)) {
			return fail({
				code: "invalid-destination",
				message:
					`destination is inside the AICore checkout: ${destination}. ` +
					"The source tree is read-only to synchronization; choose a separate project.",
			});
		}

		const bindingsPath = `${destination}/${BINDINGS_RELATIVE_PATH}`;
		const destinationIsBound = await files.isFile(bindingsPath);

		const editorResult = resolveDestinationEditor(requestedEditor, saved, destination, destinationIsBound);
		if (!editorResult.ok) {
			return editorResult;
		}
		const editor: SupportedEditor = editorResult.value;

		const synchronization: SynchronizationRequest = {
			sourceRoot: checkoutRoot,
			destinationRoot: destination,
			bindingsPath,
			editor,
			...(requestedUnits === undefined ? {} : { units: requestedUnits }),
		};

		const writeOutcome = await synchronize.execute({
			bindingsPath,
			sourceRoot: checkoutRoot,
			destinationRoot: destination,
			editor,
			...(requestedUnits === undefined ? {} : { units: requestedUnits }),
		});

		if (!writeOutcome.ok) {
			return succeed(this.#outcome(destination, editor, !destinationIsBound, [writeOutcome], false));
		}

		const selection = selectionToSave(request.target, requestedEditor, destination, editor);
		if (selection !== undefined) {
			await selections.write(selection);
		}

		const verificationOutcome = await check.execute(synchronization);

		return succeed(
			this.#outcome(
				destination,
				editor,
				!destinationIsBound,
				[writeOutcome, verificationOutcome],
				verificationOutcome.ok,
			),
		);
	}

	#outcome(
		destination: string,
		editor: SupportedEditor,
		enrolled: boolean,
		runs: readonly OperationOutcome[],
		current: boolean,
	): SynchronizeOutcome {
		return { destination, editor, enrolled, runs, current };
	}

	#resolveRequestedEditor(requested: string | undefined): Result<SupportedEditor | undefined> {
		if (requested === undefined) {
			return succeed(undefined);
		}
		const resolved = resolveEditor(requested);
		return resolved.ok ? succeed(resolved.value) : resolved;
	}
}
