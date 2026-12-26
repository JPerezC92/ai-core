/**
 * Domain port: ask before deleting managed files.
 */

export interface RetirementConfirmer {
	/** Ask one question about the exact paths and return the user's answer. */
	confirm(paths: readonly string[]): Promise<boolean>;
}
