/**
 * Application operation: refuse a run whose reads or writes are unsafe.
 *
 * It chooses the paths each preflight phase judges, has them observed, and lets
 * the write-target rule decide. A target the filesystem will not resolve is
 * refused as malformed input.
 */

import { type SynchronizationFailure, invalid } from "#domain/synchronization/failures.ts";
import type {
	PlannedMutation,
	PlannedRead,
	WriteTargetCandidate,
	WriteTargetProbe,
} from "#domain/synchronization/ports.ts";
import { refuseReadTargets, refuseWriteTargets, writeTargetKind } from "#domain/synchronization/write-targets.ts";

/** The roots one run reads from and writes to. */
export type PreflightRoots = {
	readonly sourceRoot: string;
	readonly destinationRoot: string;
};

/**
 * What one preflight phase judges: the paths whose contents are read, before
 * they are read, or the effective mutations, before the first one happens.
 */
export type WriteTargetRequest = PreflightRoots &
	(
		| { readonly phase: "read"; readonly readPaths: readonly PlannedRead[] }
		| { readonly phase: "mutations"; readonly mutations: readonly PlannedMutation[] }
	);

export type RefuseUnsafeTargetsDependencies = {
	readonly probe: WriteTargetProbe;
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
			targets: candidates(request),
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
}

function candidates(request: WriteTargetRequest): readonly WriteTargetCandidate[] {
	if (request.phase === "read") {
		return request.readPaths.map((read) => ({ kind: writeTargetKind(read.owner), path: read.path }));
	}
	return request.mutations.map((mutation) => ({
		kind: writeTargetKind(mutation.owner),
		path: mutation.path,
		directoryTarget: mutation.kind === "directory-create",
	}));
}
