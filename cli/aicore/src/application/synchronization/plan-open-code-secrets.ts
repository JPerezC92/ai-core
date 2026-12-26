/**
 * Application operation: plan the OpenCode secret writes of one run.
 *
 * The setup is planned before it runs, from the state the planned payload writes
 * leave behind, so the write-target preflight validates its writes before the
 * first one happens. The ignore file is read only after the read preflight
 * cleared that path, and an existing credential is never read.
 */

import { OPENCODE_CONFIGURATION_PATH } from "#domain/synchronization/constants.ts";
import { type EditorProfile, OPENCODE_EDITOR } from "#domain/synchronization/editor-profile.ts";
import type { SynchronizationFailure } from "#domain/synchronization/failures.ts";
import { OPENCODE_SECRETS_PATHS, openCodeSecretsMutations } from "#domain/synchronization/open-code-secrets.ts";
import type {
	DestinationFiles,
	FilesystemLayout,
	PlannedMutation,
	PlannedPayload,
} from "#domain/synchronization/ports.ts";
import { projectedPayloadText } from "#domain/synchronization/write-targets.ts";

import type { RefuseUnsafeTargets, WriteTargetRequest } from "./refuse-unsafe-targets.ts";

export type OpenCodeSecretsPlanRequest = {
	readonly editor: EditorProfile;
	readonly destinationRoot: string;
	readonly payload: readonly PlannedPayload[];
	/** The run the read preflight judges. */
	readonly preflight: Omit<WriteTargetRequest, "phase" | "readPaths" | "mutations">;
};

export type OpenCodeSecretsPlan =
	| { readonly ok: true; readonly mutations: readonly PlannedMutation[] }
	| { readonly ok: false; readonly failure: SynchronizationFailure };

export type PlanOpenCodeSecretsDependencies = {
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
	readonly guard: RefuseUnsafeTargets;
};

export class PlanOpenCodeSecrets {
	readonly #dependencies: PlanOpenCodeSecretsDependencies;

	constructor(dependencies: PlanOpenCodeSecretsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(request: OpenCodeSecretsPlanRequest): Promise<OpenCodeSecretsPlan> {
		const { destinations, layout, guard } = this.#dependencies;
		const { editor, destinationRoot, payload, preflight } = request;

		const configuration = layout.join(destinationRoot, OPENCODE_CONFIGURATION_PATH);
		const projectedConfiguration = projectedPayloadText(configuration, payload);
		const configurationPresent =
			projectedConfiguration !== undefined ? projectedConfiguration !== null : await layout.exists(configuration);
		if (editor !== OPENCODE_EDITOR || !configurationPresent) {
			return { ok: true, mutations: [] };
		}

		const gitignorePath = layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.gitignore);
		let gitignore = projectedPayloadText(gitignorePath, payload);
		if (gitignore === undefined) {
			const refusal = await guard.execute({
				...preflight,
				phase: "read",
				readPaths: [{ path: gitignorePath, owner: "secret" }],
			});
			if (refusal !== null) {
				return { ok: false, failure: refusal };
			}
			gitignore = await destinations.readText(gitignorePath);
		}

		const mutations = openCodeSecretsMutations({
			gitignore,
			// Existence alone: a path that exists as a file is neither created nor
			// refused here.
			secretsDirectoryExists: await layout.exists(
				layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.secretsDirectory),
			),
			secretFileExists: await layout.exists(layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.secretFile)),
		});
		return {
			ok: true,
			mutations: mutations.map((mutation) => ({
				path: layout.join(destinationRoot, mutation.path),
				kind: mutation.kind === "directory" ? "directory-create" : "file-write",
				owner: mutation.kind === "directory" ? "directory" : "secret",
			})),
		};
	}
}
