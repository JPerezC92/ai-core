/**
 * Delivery: ask the operator to confirm adoption of existing files.
 *
 * The list goes to standard error, the question to standard error, and the
 * answer is read from standard input. A non-interactive run never guesses: it
 * declines without asking, so no file is replaced and nothing is recorded.
 */

import { createInterface } from "node:readline/promises";

import type { AdoptionConfirmer, AdoptionRequest } from "#application/synchronization/confirm-adoption.ts";

export class ConsoleAdoptionConfirmer implements AdoptionConfirmer {
	readonly #interactive: boolean;
	readonly #write: (line: string) => void;

	constructor(interactive: boolean, write: (line: string) => void) {
		this.#interactive = interactive;
		this.#write = write;
	}

	async confirm(request: AdoptionRequest): Promise<boolean> {
		this.#write("The following existing files are not recorded as Core-owned:");
		if (request.reportPath === null) {
			for (const path of request.paths) {
				this.#write(`  ${path}`);
			}
		} else {
			this.#write(`  ${request.paths.length} paths; the full list is in ${request.reportPath}`);
		}
		this.#write("Confirming replaces them with the Core versions and records them as Core-owned.");

		if (!this.#interactive) {
			this.#write("No interactive terminal: nothing was written.");
			return false;
		}

		const readline = createInterface({ input: process.stdin, output: process.stderr });
		try {
			const answer = await readline.question("Adopt them? [y/N] ");
			const normalized = answer.trim().toLowerCase();
			return normalized === "y" || normalized === "yes";
		} finally {
			readline.close();
		}
	}
}
