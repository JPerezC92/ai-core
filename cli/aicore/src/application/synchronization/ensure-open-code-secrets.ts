/**
 * Application operation: create an OpenCode destination's missing secret paths
 * and ignore rule, after the payload writes.
 */

import { OPENCODE_CONFIGURATION_PATH } from "#domain/synchronization/constants.ts";
import { type EditorProfile, OPENCODE_EDITOR } from "#domain/synchronization/editor-profile.ts";
import { OPENCODE_SECRETS_PATHS, openCodeSecretsMutations } from "#domain/synchronization/open-code-secrets.ts";
import type { DestinationFiles, FilesystemLayout } from "#domain/synchronization/ports.ts";

export type EnsureOpenCodeSecretsDependencies = {
	readonly destinations: DestinationFiles;
	readonly layout: FilesystemLayout;
};

export class EnsureOpenCodeSecrets {
	readonly #dependencies: EnsureOpenCodeSecretsDependencies;

	constructor(dependencies: EnsureOpenCodeSecretsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(editor: EditorProfile, destinationRoot: string): Promise<void> {
		const { destinations, layout } = this.#dependencies;
		if (
			editor !== OPENCODE_EDITOR ||
			!(await layout.exists(layout.join(destinationRoot, OPENCODE_CONFIGURATION_PATH)))
		) {
			return;
		}

		const mutations = openCodeSecretsMutations({
			gitignore: await destinations.readText(layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.gitignore)),
			secretsDirectoryExists: await layout.exists(
				layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.secretsDirectory),
			),
			secretFileExists: await layout.exists(layout.join(destinationRoot, OPENCODE_SECRETS_PATHS.secretFile)),
		});
		for (const mutation of mutations) {
			const path = layout.join(destinationRoot, mutation.path);
			if (mutation.kind === "directory") {
				await layout.ensureDirectory(path);
				continue;
			}
			await destinations.writeBytes(path, mutation.content);
		}
	}
}
