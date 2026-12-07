/**
 * Application port: ask before adopting existing files.
 *
 * A run that would replace files already present at desired paths shows the
 * list — or the destination report that carries it — and waits for the user's
 * decision. Nothing is replaced before the answer, and a declined or
 * non-interactive run writes nothing.
 */

/** What the operator is asked to decide. */
export type AdoptionRequest = {
	/** Destination-relative paths whose current content would be replaced. */
	readonly paths: readonly string[];
	/** The destination-local report holding the full list, when one was written. */
	readonly reportPath: string | null;
};

/** Asks one adoption question and returns the user's answer. */
export type AdoptionConfirmer = {
	confirm(request: AdoptionRequest): Promise<boolean>;
};
