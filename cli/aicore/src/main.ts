/**
 * Composition root: parse the command line, wire adapters, and serialize results.
 *
 * The only place concrete infrastructure is constructed (contract C4) and the
 * only place transport encodings exist (C6, P2). Everything below depends on
 * ports or on the application operations it is composed from.
 */

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { LOCAL_CONFIG_OVERRIDE_ENV_VAR, SUPPORTED_EDITORS } from "#domain/constants.ts";
import { ADVANCED_COMMANDS, SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import type { OperatorSettings } from "#domain/settings.ts";
import type {
	BindingsStore,
	ClearanceStore,
	DestinationFiles,
	FilesystemLayout,
	SourceFiles,
	WriteTargetProbe,
} from "#domain/synchronization/ports.ts";
import { RunAdvancedCommand, type AdvancedCommandDependencies } from "#application/run-advanced-command.ts";
import { SynchronizeDestination } from "#application/synchronize-destination.ts";
import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";
import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { ConfirmRetirements } from "#application/synchronization/confirm-retirements.ts";
import { EnsureOpenCodeSecrets } from "#application/synchronization/ensure-open-code-secrets.ts";
import { PlanOpenCodeSecrets } from "#application/synchronization/plan-open-code-secrets.ts";
import { PlanDistribution } from "#application/synchronization/plan-distribution.ts";
import { PlanOwnership } from "#application/synchronization/plan-ownership.ts";
import { RefuseUnsafeTargets } from "#application/synchronization/refuse-unsafe-targets.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import { toCommandArguments } from "#delivery/command-arguments.ts";
import { EXIT_INVALID, EXIT_OK } from "#delivery/exit-status.ts";
import { advancedFailureMessage, syncFailureMessage } from "#delivery/failure-messages.ts";
import { parseInvocation } from "#delivery/invocation.ts";
import { renderReport, renderSync } from "#delivery/reporting.ts";
import { ConsoleStreamWriter, type StreamWriter } from "#delivery/stream-writer.ts";
import {
	reportFileSystemFailure,
	reportMalformed,
	reportOutcome,
	reportSynchronizationFailure,
	type SynchronizationReport,
} from "#delivery/synchronization-report.ts";
import { RunDestinationProbe } from "#delivery/run-destination.ts";
import { LocalFilesystemProbe } from "#infrastructure/filesystem-probe.ts";
import { CorruptSelectionError, LocalJsonSelectionStore } from "#infrastructure/selection-store.ts";
import { YamlBindingsStore } from "#infrastructure/synchronization/bindings-store.ts";
import { JsonClearanceStore } from "#infrastructure/synchronization/clearance-store.ts";
import { LocalDestinationFiles } from "#infrastructure/synchronization/local-destination-files.ts";
import { isFileSystemError } from "#infrastructure/synchronization/local-files.ts";
import { LocalFilesystemLayout } from "#infrastructure/synchronization/local-filesystem-layout.ts";
import { LocalSourceFiles } from "#infrastructure/synchronization/local-source-files.ts";
import { LocalSyncReport } from "#infrastructure/synchronization/local-sync-report.ts";
import { LocalWriteTargetProbe } from "#infrastructure/synchronization/write-target-probe.ts";
import { ConsoleRetirementConfirmer } from "#delivery/retirement-confirmation.ts";
import { ConsoleAdoptionConfirmer } from "#delivery/adoption-confirmation.ts";

/** The AICore checkout root: three levels above this module's directory. */
export function checkoutRoot(): string {
	const here = dirname(fileURLToPath(import.meta.url));
	return join(here, "..", "..", "..");
}

export const USAGE = `aicore — synchronization CLI

Usage:
  pnpm aicore sync [--target <path>] [--editor <editor>] [--unit <unit>]...
  pnpm aicore check --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...
  pnpm aicore apply --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...
  pnpm aicore init  --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...

Options for sync:
  --target <path>          destination project; remembered for later runs.
                           Relative --target paths are resolved against the
                           current working directory.
  --editor <editor>        editor to distribute for (${SUPPORTED_EDITORS.join(", ")}).
                           Each editor receives the shared content and its own agent
                           directory; only an editor with a merge target receives the
                           project configuration.
  --unit <unit>            distribute one selectable unit; repeat it to select more
                           (${SELECTABLE_UNITS.join(", ")}). The baseline always
                           travels. The choice is recorded in the destination's
                           inventory and reused by later runs.
  -h, --help               show this message

A destination's editor is fixed by its enrollment; changing it is a
destination-owned migration, not something a synchronization performs.

Advanced commands (${ADVANCED_COMMANDS.join(", ")}) pass their arguments straight
to the existing synchronization engine and keep its exit status unchanged.

The tool never runs Git. It distributes the files of the checkout it is given and
records no source revision.

Environment:
  ${LOCAL_CONFIG_OVERRIDE_ENV_VAR}   override the operator-local selection file path

Exit status: 0 current, applied, or a proposal with nothing for the destination
owner to do; 1 drift reported by the engine, or a proposal the destination owner
must act on; 2 invalid input or unavailable configuration.`;

/**
 * The synchronization adapters one command runs over.
 *
 * One explicit data-only record: the application operations declare the ports
 * they need, and the composition root supplies the same adapters to each of
 * them.
 */
type SynchronizationDependencies = {
	readonly bindings: BindingsStore;
	readonly clearance: ClearanceStore;
	readonly sources: SourceFiles;
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
	readonly probe: WriteTargetProbe;
};

function operatorSettings(environment: Readonly<Record<string, string | undefined>>): OperatorSettings {
	return {
		localConfigPath: environment[LOCAL_CONFIG_OVERRIDE_ENV_VAR],
	};
}

/** Build the synchronization operations over the local adapters. */
function createSynchronizationOperations(): AdvancedCommandDependencies {
	const layout = new LocalFilesystemLayout();
	const dependencies: SynchronizationDependencies = {
		bindings: new YamlBindingsStore(),
		clearance: new JsonClearanceStore(),
		sources: new LocalSourceFiles(),
		destinations: new LocalDestinationFiles(),
		layout,
		probe: new LocalWriteTargetProbe(),
	};

	// The distribution engine is composed here, at the composition root, and
	// injected into the coordinator through its dependency object.
	const ownership = new PlanOwnership({
		probe: {
			join: (root, path) => layout.join(root, path),
			exists: (path) => layout.exists(path),
		},
	});
	const plan = new PlanDistribution({
		sources: dependencies.sources,
		destinations: dependencies.destinations,
		layout,
		ownership,
	});
	const clearanceModes = new ReadClearanceModes({ clearance: dependencies.clearance, layout });
	const guard = new RefuseUnsafeTargets({ probe: dependencies.probe, layout });
	const planSecrets = new PlanOpenCodeSecrets({
		destinations: dependencies.destinations,
		layout,
		guard,
	});
	const ensureSecrets = new EnsureOpenCodeSecrets({ destinations: dependencies.destinations, layout });
	const confirm = new ConfirmRetirements({
		confirmer: new ConsoleRetirementConfirmer(process.stdin.isTTY === true, (line) => {
			process.stderr.write(`${line}\n`);
		}),
	});
	const synchronize = new SynchronizeDistribution({
		bindings: dependencies.bindings,
		clearanceModes,
		planSecrets,
		ensureSecrets,
		destinations: dependencies.destinations,
		layout,
		guard,
		plan,
		confirm,
		adoption: new ConsoleAdoptionConfirmer(process.stdin.isTTY === true, (line) => {
			process.stderr.write(`${line}\n`);
		}),
		report: new LocalSyncReport(),
	});

	return {
		check: new VerifyDestinations({ bindings: dependencies.bindings, clearanceModes, layout }),
		synchronize,
	};
}

/** Write one reported result and return its exit status. */
function writeReport(writer: StreamWriter, report: SynchronizationReport): number {
	const rendered = renderReport(report);
	writer.writeStdout(rendered.stdout);
	writer.writeStderr(rendered.stderr);
	return rendered.status;
}

export async function main(
	argv: readonly string[],
	environment: Readonly<Record<string, string | undefined>> = process.env,
	writer: StreamWriter = new ConsoleStreamWriter(),
): Promise<number> {
	const parsed = parseInvocation(argv);
	if (!parsed.ok) {
		writer.writeStderr([parsed.message]);
		return EXIT_INVALID;
	}

	const invocation = parsed.value;
	if (invocation.kind === "help" || invocation.help) {
		writer.writeStdout([USAGE]);
		return EXIT_OK;
	}

	const root = checkoutRoot();
	const settings = operatorSettings(environment);
	const operations = createSynchronizationOperations();
	// The destination a `sync` run resolved, so a boundary failure it raises can be
	// rendered the way a failed write always was. Reconcile builds its own probe.
	const syncFiles = new RunDestinationProbe(new LocalFilesystemProbe());

	try {
		if (invocation.kind === "advanced") {
			const arguments_ = toCommandArguments(invocation.command, invocation.passthrough);
			if (!arguments_.ok) {
				return writeReport(writer, reportMalformed(arguments_.message));
			}

			const outcome = await new RunAdvancedCommand(operations).execute(arguments_);
			if (!outcome.ok) {
				writer.writeStderr([advancedFailureMessage(outcome.failure)]);
				return EXIT_INVALID;
			}
			return writeReport(writer, reportOutcome(outcome.value));
		}

		const result = await new SynchronizeDestination({
			checkoutRoot: root,
			...operations,
			files: syncFiles,
			selections: new LocalJsonSelectionStore(root, settings.localConfigPath),
		}).execute({
			target: invocation.target,
			editor: invocation.editor,
			units: invocation.units,
		});

		if (!result.ok) {
			writer.writeStderr([syncFailureMessage(result.failure)]);
			return EXIT_INVALID;
		}

		const rendered = renderSync(result.value);
		writer.writeStdout(rendered.stdout);
		writer.writeStderr(rendered.stderr);
		return rendered.status;
	} catch (error) {
		if (error instanceof CorruptSelectionError) {
			writer.writeStderr([error.message]);
			return EXIT_INVALID;
		}
		// A genuine filesystem condition is a synchronization result at the
		// published exit contract: the destination is not current, and a later
		// `check` is required. A programming exception stays an exception, because
		// a fabricated drift report would claim drift that never happened (C5).
		if (isFileSystemError(error)) {
			const reason = error instanceof Error ? error.message : String(error);
			// A `sync` run reports the destination it failed on the way a failed write
			// always did; a command that resolved no destination keeps the bare
			// diagnostic.
			const destination = syncFiles.destination;
			return writeReport(
				writer,
				destination === null
					? reportFileSystemFailure(reason)
					: reportSynchronizationFailure(destination, reason),
			);
		}
		throw error;
	}
}

function invokedDirectly(): boolean {
	const entry = process.argv[1];
	if (entry === undefined) {
		return false;
	}
	return resolve(entry) === resolve(fileURLToPath(import.meta.url));
}

if (invokedDirectly()) {
	process.exitCode = await main(process.argv.slice(2));
}
