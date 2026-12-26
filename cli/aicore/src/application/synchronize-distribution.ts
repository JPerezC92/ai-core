/**
 * Application operation: synchronize one destination.
 *
 * The desired distribution comes from the clearance registry; the managed
 * inventory comes from the destination's bindings. The lifecycle decides every
 * path. A collision blocks the run before any write and produces the blocked
 * report; otherwise the run writes, deletes what the user confirmed, and
 * records the desired set as the new inventory. No content is interpreted.
 */

import { admitBindings, protectedExclusionFailure } from "#domain/synchronization/bindings.ts";
import type { BindingsDocument } from "#domain/synchronization/bindings.ts";
import { omitMcpServersOf } from "#domain/synchronization/clearance.ts";
import { renderCollisionReport } from "#domain/synchronization/collision-report.ts";
import { drift, failed, invalid, succeeded, type OperationOutcome } from "#domain/synchronization/failures.ts";
import type { EditorProfile } from "#domain/synchronization/editor-profile.ts";
import { effectiveEditor, editorMismatch } from "#domain/synchronization/editor-profile.ts";
import type {
	BindingsStore,
	DestinationFiles,
	FilesystemLayout,
	PlannedMutation,
	PlannedPayload,
	PlannedRead,
	SyncReportWrite,
	SyncReportWriter,
} from "#domain/synchronization/ports.ts";

import { invalidClearance, type ReadClearanceModes } from "./synchronization/clearance-modes.ts";
import type { PreflightRoots, RefuseUnsafeTargets } from "./synchronization/refuse-unsafe-targets.ts";
import type { EnsureOpenCodeSecrets } from "./synchronization/ensure-open-code-secrets.ts";
import type { PlanOpenCodeSecrets } from "./synchronization/plan-open-code-secrets.ts";
import {
	CLEARANCE_FILENAME,
	COLLISION_LIST_THRESHOLD,
	type BindingMode,
	type DistributionUnit,
	MODE_MERGE,
	SELECTABLE_UNITS,
	SYNC_REPORT_PATH,
} from "#domain/synchronization/constants.ts";
import { desiredDistribution } from "#domain/synchronization/desired-distribution.ts";
import type { DesiredEntry } from "./synchronization/plan-distribution.ts";
import { type DistributionPlan, PlanDistribution } from "./synchronization/plan-distribution.ts";
import { ConfirmRetirements } from "./synchronization/confirm-retirements.ts";
import type { AdoptionConfirmer } from "#domain/ports/adoption-confirmer.ts";

/** What one synchronization run is asked to do. */
export type SynchronizeDistributionRequest = {
	readonly bindingsPath: string;
	readonly sourceRoot: string;
	readonly destinationRoot: string;
	/** The requested editor profile; absent falls back to the recorded one. */
	readonly editor: EditorProfile | undefined;
	/** The requested units; absent keeps the destination's recorded selection. */
	readonly units?: readonly DistributionUnit[];
};

/** Collaborators the run needs. */
export type SynchronizeDistributionDependencies = {
	readonly bindings: BindingsStore;
	readonly clearanceModes: ReadClearanceModes;
	readonly planSecrets: PlanOpenCodeSecrets;
	readonly ensureSecrets: EnsureOpenCodeSecrets;
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
	readonly guard: RefuseUnsafeTargets;
	readonly plan: PlanDistribution;
	readonly confirm: ConfirmRetirements;
	readonly adoption: AdoptionConfirmer;
	readonly report: SyncReportWriter;
};

export class SynchronizeDistribution {
	readonly #dependencies: SynchronizeDistributionDependencies;

	constructor(dependencies: SynchronizeDistributionDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: SynchronizeDistributionRequest): Promise<OperationOutcome> {
		const {
			bindings,
			clearanceModes,
			planSecrets,
			ensureSecrets,
			destinations,
			layout,
			guard,
			plan,
			confirm,
			adoption,
		} = this.#dependencies;

		// The inventory is read before anything else and written last, both through
		// this one path, so it is cleared before the first read follows it.
		const roots = { sourceRoot: request.sourceRoot, destinationRoot: request.destinationRoot };
		const bindingsRefusal = await guard.execute({
			...roots,
			phase: "read",
			readPaths: [{ path: request.bindingsPath, owner: "bindings" }],
		});
		if (bindingsRefusal !== null) {
			return failed(bindingsRefusal);
		}

		const declared = await bindings.load(request.bindingsPath);
		const loaded = declared === null ? null : admitBindings(declared);
		if (loaded === null && (await layout.exists(request.bindingsPath))) {
			return failed(invalid(`invalid bindings: ${request.bindingsPath}`));
		}
		const document: BindingsDocument = loaded ?? {
			editor: null,
			exclude: [],
			units: [...SELECTABLE_UNITS],
			bindings: [],
		};
		// An explicit selection wins; otherwise the destination's own record decides,
		// so an inventory written before units existed keeps receiving every unit.
		const units = request.units ?? document.units;
		const editor = effectiveEditor(request.editor, document.editor);
		const mismatch = editorMismatch(document.editor, request.editor);
		if (mismatch !== null) {
			return failed(mismatch);
		}
		const protectedExclusion = protectedExclusionFailure(document);
		if (protectedExclusion !== null) {
			return failed(protectedExclusion);
		}

		const clearance = await clearanceModes.execute(request.sourceRoot, editor);
		const clearancePath = layout.join(request.sourceRoot, CLEARANCE_FILENAME);
		if (!clearance.exists) {
			return failed(drift(`missing clearance file: ${clearancePath}`));
		}
		if (clearance.entries === null) {
			return failed(invalidClearance(clearancePath, clearance));
		}

		// Every path whose contents this run reads is cleared before it is read.
		const reads: readonly PlannedRead[] = document.bindings.flatMap((entry) =>
			entry.destinations.map((destination) => ({
				path: layout.join(request.destinationRoot, destination),
				owner: "payload" as const,
			})),
		);
		const readRefusal = await guard.execute({
			...roots,
			phase: "read",
			readPaths: reads,
		});
		if (readRefusal !== null) {
			return failed(readRefusal);
		}

		let desired: DesiredEntry[] = [];
		for (const [source, destination] of desiredDistribution(
			clearance.destinations,
			clearance.entries,
			document.exclude,
			units,
		)) {
			const mode = clearance.modes.get(source);
			if (mode === undefined) {
				continue;
			}
			const format = clearance.formats.get(source);
			desired.push({
				source,
				destination,
				mode,
				omitMcpServers: [...omitMcpServersOf(clearance.entries.get(source))],
				...(format === undefined ? {} : { format }),
			});
		}

		// A merge-mode configuration names instructions for paths this run may not
		// deliver. Every cleared path left out by unit selection or exclusion is
		// removed from destination instructions instead of pointing at nothing.
		const desiredSources = new Set(desired.map((entry) => entry.source));
		const omitInstructions = [...clearance.destinations.entries()]
			.filter(([source]) => !desiredSources.has(source))
			.map(([, destination]) => destination);
		desired = desired.map((entry) => (entry.mode === MODE_MERGE ? { ...entry, omitInstructions } : entry));

		const managed = document.bindings.flatMap((entry) => entry.destinations);
		const firstPlan = await plan.execute({
			sourceRoot: request.sourceRoot,
			destinationRoot: request.destinationRoot,
			managed,
			desired,
		});

		if (firstPlan.kind === "failed") {
			return failed(firstPlan.failure);
		}

		let planned: Extract<DistributionPlan, { kind: "planned" }>;
		if (firstPlan.kind === "blocked") {
			const collisions = firstPlan.collisions;
			const paths = collisions.map((collision) => collision.path);
			let reportPath: string | null = null;
			let reportFailure: string | null = null;
			if (paths.length > COLLISION_LIST_THRESHOLD) {
				const written = await this.#writeReport(
					roots,
					renderCollisionReport({ destination: request.destinationRoot, collisions }),
				);
				if (written.ok) {
					reportPath = written.path;
				} else {
					reportFailure = written.reason;
				}
			}

			const accepted = await adoption.confirm({ paths, reportPath });
			if (!accepted) {
				const detail =
					reportPath !== null
						? ` Report: ${reportPath}`
						: reportFailure !== null
							? ` The report could not be written: ${reportFailure}`
							: "";
				return failed(
					drift(
						`adoption declined on ${String(paths.length)} path(s): ${paths.join(", ")}. Nothing was written.${detail}`,
					),
				);
			}

			const adopted = await plan.execute({
				sourceRoot: request.sourceRoot,
				destinationRoot: request.destinationRoot,
				managed: [...managed, ...paths],
				desired,
			});
			if (adopted.kind !== "planned") {
				return failed(drift(`adoption could not be planned: ${paths.join(", ")}. Nothing was written.`));
			}
			planned = adopted;
		} else {
			planned = firstPlan;
		}

		// The secret setup is planned from the payload this run leaves behind, and
		// its own writes join the mutation set the preflight validates.
		const payload: PlannedPayload[] = [
			...planned.writes.map((write) =>
				write.kind === "bytes"
					? { kind: "byte-write" as const, path: write.path, content: write.content }
					: { kind: "text-write" as const, path: write.path, content: write.content },
			),
			...planned.deletions.map((deletion) => ({
				kind: "file-delete" as const,
				path: layout.join(request.destinationRoot, deletion),
			})),
		];
		const secrets = await planSecrets.execute({
			editor,
			destinationRoot: request.destinationRoot,
			payload,
			preflight: roots,
		});
		if (!secrets.ok) {
			return failed(secrets.failure);
		}

		// Every write and deletion this run would perform is refused before the
		// first one when a target is unsafe: a link, a non-regular file, a path
		// that escapes the destination, or a path aliasing the source tree.
		const mutations: PlannedMutation[] = [
			...planned.writes.map((write) => ({
				path: write.path,
				kind: "file-write" as const,
				owner: "payload" as const,
			})),
			...planned.deletions.map((deletion) => ({
				path: layout.join(request.destinationRoot, deletion),
				kind: "file-delete" as const,
				owner: "payload" as const,
			})),
			...secrets.mutations,
			{ path: request.bindingsPath, kind: "file-write", owner: "bindings" },
		];
		const refusal = await guard.execute({
			...roots,
			phase: "mutations",
			mutations,
		});
		if (refusal !== null) {
			return failed(refusal);
		}

		const decision = await confirm.execute(planned.deletions);
		if (decision.kind === "declined") {
			return failed(drift(`deletion declined: ${decision.paths.join(", ")}; nothing was written`));
		}

		for (const write of planned.writes) {
			await layout.ensureDirectory(layout.parent(write.path));
			if (write.kind === "bytes") {
				await destinations.writeBytes(write.path, write.content);
				continue;
			}
			await destinations.writeText(write.path, write.content);
		}
		for (const deletion of planned.deletions) {
			await destinations.remove(layout.join(request.destinationRoot, deletion));
		}
		await ensureSecrets.execute(editor, request.destinationRoot);

		const pinned: BindingsDocument = {
			...document,
			editor,
			units,
			bindings: groupBySource(desired),
		};
		await bindings.save(request.bindingsPath, pinned);

		const parts = ["applied"];
		if (planned.deletions.length > 0) {
			parts.push(`retired: ${planned.deletions.join(", ")}`);
		}
		return succeeded(parts.join("; "));
	}

	/**
	 * Write the collision report, unless its path is unsafe.
	 *
	 * The report is written before the run's mutations are known, so the mutation
	 * preflight cannot cover it. An unsafe path makes the report unwritable rather
	 * than failing the run, because the collisions must still reach the operator.
	 */
	async #writeReport(roots: PreflightRoots, text: string): Promise<SyncReportWrite> {
		const { guard, layout, report } = this.#dependencies;
		const path = layout.join(roots.destinationRoot, SYNC_REPORT_PATH);
		const refusal = await guard.execute({
			...roots,
			phase: "mutations",
			mutations: [{ path, kind: "file-write", owner: "report" }],
		});
		return refusal === null ? report.write(path, text) : { ok: false, reason: refusal.message };
	}
}

/** Project the desired set onto the inventory's source-to-destinations shape. */
function groupBySource(desired: readonly DesiredEntry[]): BindingsDocument["bindings"] {
	const grouped = new Map<string, { readonly destinations: string[]; readonly mode: BindingMode }>();
	for (const entry of desired) {
		const current = grouped.get(entry.source) ?? { destinations: [], mode: entry.mode };
		current.destinations.push(entry.destination);
		grouped.set(entry.source, current);
	}
	return [...grouped.entries()].map(([source, group]) => ({
		source,
		destinations: group.destinations,
		declaredMode: group.mode,
	}));
}
