/**
 * Domain rule: the local secret setup an OpenCode destination needs.
 *
 * The shipped configuration references `{file:../.secrets/context7-api-key}`.
 * A missing directory or credential file is created, the credential empty, and
 * the destination's ignore file gains an effective `.secrets/` rule. An existing
 * credential file is never read or rewritten.
 */

import { withSecretsIgnore } from "./secrets-ignore.ts";

const SECRETS_DIRECTORY = ".secrets";

/** The destination-relative paths the setup reads or changes. */
export const OPENCODE_SECRETS_PATHS = {
	gitignore: ".gitignore",
	secretsDirectory: SECRETS_DIRECTORY,
	secretFile: `${SECRETS_DIRECTORY}/context7-api-key`,
} as const;

export type OpenCodeSecretsFacts = {
	readonly gitignore: string | null;
	readonly secretsDirectoryExists: boolean;
	readonly secretFileExists: boolean;
};

/** One change, at a destination-relative path. */
export type OpenCodeSecretsMutation =
	| { readonly kind: "directory"; readonly path: string }
	| { readonly kind: "file"; readonly path: string; readonly content: Uint8Array };

/** The changes the setup makes, in the order they are made. */
export function openCodeSecretsMutations(facts: OpenCodeSecretsFacts): readonly OpenCodeSecretsMutation[] {
	const mutations: OpenCodeSecretsMutation[] = [];
	const nextIgnore = withSecretsIgnore(facts.gitignore);
	if (nextIgnore !== facts.gitignore) {
		mutations.push({
			kind: "file",
			path: OPENCODE_SECRETS_PATHS.gitignore,
			content: new TextEncoder().encode(nextIgnore),
		});
	}
	if (!facts.secretsDirectoryExists) {
		mutations.push({ kind: "directory", path: OPENCODE_SECRETS_PATHS.secretsDirectory });
	}
	if (!facts.secretFileExists) {
		mutations.push({ kind: "file", path: OPENCODE_SECRETS_PATHS.secretFile, content: new Uint8Array() });
	}
	return mutations;
}
