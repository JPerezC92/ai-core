/**
 * Delivery: ask the operator to confirm a planned deletion.
 *
 * The list goes to standard error, the question to standard error, and the
 * answer is read from standard input. A non-interactive run never guesses: it
 * declines without asking, so no file is deleted and the caller reports the
 * paths it would have removed.
 */

import { createInterface } from "node:readline/promises";

import type { RetirementConfirmer } from "#application/synchronization/confirm-retirements.ts";

export class ConsoleRetirementConfirmer implements RetirementConfirmer {
	readonly #interactive: boolean;
	readonly #write: (line: string) => void;

	constructor(interactive: boolean, write: (line: string) => void) {
		this.#interactive = interactive;
		this.#write = write;
	}

	async confirm(paths: readonly string[]): Promise<boolean> {
		this.#write("The following managed files would be deleted:");
		for (const path of paths) {
			this.#write(`  ${path}`);
		}

		if (!this.#interactive) {
			this.#write("No interactive terminal: nothing was deleted.");
			return false;
		}

		const readline = createInterface({ input: process.stdin, output: process.stderr });
		try {
			const answer = await readline.question("Delete them? [y/N] ");
			const normalized = answer.trim().toLowerCase();
			return normalized === "y" || normalized === "yes";
		} finally {
			readline.close();
		}
	}
}
