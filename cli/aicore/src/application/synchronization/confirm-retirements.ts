/**
 * Application operation: ask before retiring managed files.
 *
 * A run that would delete managed paths shows the exact list and waits for the
 * user's decision. Nothing else in the run is authority to delete: a declined
 * answer stops the run with no file and no inventory change. A run with nothing
 * to retire never asks.
 */

/** Asks one question and returns the user's answer. */
export type RetirementConfirmer = {
	confirm(paths: readonly string[]): Promise<boolean>;
};

/** The run's next step after asking. */
export type RetirementDecision =
	| { readonly kind: "proceed" }
	| { readonly kind: "declined"; readonly paths: readonly string[] };

/** Collaborators the confirmation needs. */
export type ConfirmRetirementsDependencies = {
	readonly confirmer: RetirementConfirmer;
};

export class ConfirmRetirements {
	readonly #dependencies: ConfirmRetirementsDependencies;

	constructor(dependencies: ConfirmRetirementsDependencies) {
		this.#dependencies = dependencies;
	}

	async execute(retiring: readonly string[]): Promise<RetirementDecision> {
		if (retiring.length === 0) {
			return { kind: "proceed" };
		}

		const accepted = await this.#dependencies.confirmer.confirm([...retiring]);
		return accepted ? { kind: "proceed" } : { kind: "declined", paths: [...retiring] };
	}
}
