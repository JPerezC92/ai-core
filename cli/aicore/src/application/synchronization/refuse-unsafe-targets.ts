/**
 * Application operation: refuse a run whose reads or writes are unsafe.
 *
 * It chooses the paths each preflight phase judges, has them observed, and lets
 * the write-target rule decide. A target the filesystem will not resolve is
 * refused as malformed input.
 */

import type { BindingsDocument } from "#domain/synchronization/bindings.ts";
import type { BindingMode, CommandName } from "#domain/synchronization/constants.ts";
import { type SynchronizationFailure, invalid } from "#domain/synchronization/failures.ts";
import type {
	PlannedMutation,
	PlannedRead,
	WriteTargetCandidate,
	WriteTargetProbe,
} from "#domain/synchronization/ports.ts";
import type { PathInspection } from "#domain/ports/path-inspection.ts";
import { refuseReadTargets, refuseWriteTargets, writeTargetKind } from "#domain/synchronization/write-targets.ts";

/** Everything the write-target preflight needs to know about a command. */
export type WriteTargetRequest = {
	readonly command: CommandName;
	readonly sourceRoot: string;
	readonly destinationRoot: string;
	readonly bindingsPath: string;
	readonly document: BindingsDocument;
	readonly modes: ReadonlyMap<string, BindingMode>;
	/** The preflight phase: the reads to validate, or the mutations to validate. */
	readonly phase?: "read" | "mutations";
	/** The paths whose contents are read, validated before they are read. */
	readonly readPaths?: readonly PlannedRead[];
	/** The effective mutations, validated before the first mutation happens. */
	readonly mutations?: readonly PlannedMutation[];
};

export type RefuseUnsafeTargetsDependencies = {
	readonly probe: WriteTargetProbe;
	readonly layout: Pick<PathInspection, "join">;
};

export class RefuseUnsafeTargets {
	readonly #dependencies: RefuseUnsafeTargetsDependencies;

	constructor(dependencies: RefuseUnsafeTargetsDependencies) {
		this.#dependencies = dependencies;
	}

	/** Return the refusal these targets earn, or `null` when all are safe. */
	async execute(request: WriteTargetRequest): Promise<SynchronizationFailure | null> {
		const reading = request.phase === "read";
		const observed = await this.#dependencies.probe.observe({
			sourceRoot: request.sourceRoot,
			destinationRoot: request.destinationRoot,
			targets: this.#candidates(request),
			sourceIdentities: !reading,
		});
		if (!observed.ok) {
			return invalid(`invalid write target: could not resolve write target: ${observed.reason}`);
		}
		const { facts } = observed;
		if (reading) {
			return refuseReadTargets({
				sourceRoot: facts.sourceRoot,
				destinationRoot: facts.destinationRoot,
				reads: facts.targets,
			});
		}
		return refuseWriteTargets(facts);
	}

	#candidates(request: WriteTargetRequest): readonly WriteTargetCandidate[] {
		if (request.phase === "read") {
			return (request.readPaths ?? []).map((read) => ({ kind: writeTargetKind(read.owner), path: read.path }));
		}
		if (request.phase === "mutations") {
			return (request.mutations ?? []).map((mutation) => ({
				kind: writeTargetKind(mutation.owner),
				path: mutation.path,
				directoryTarget: mutation.kind === "directory-create",
			}));
		}
		if (request.command === "check") {
			return [];
		}
		const payload = request.document.bindings.flatMap((entry) =>
			entry.destinations.map((destination) => ({
				kind: "destination payload" as const,
				path: this.#dependencies.layout.join(request.destinationRoot, destination),
			})),
		);
		return [...payload, { kind: "bindings", path: request.bindingsPath }];
	}
}
