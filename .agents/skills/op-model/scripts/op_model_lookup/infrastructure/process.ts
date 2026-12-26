/** Process adapter: fetch `opencode models` output and map it to models. */

import { spawnSync } from "node:child_process";

import type { Model, ModelSource, ParseIssue } from "#scripts/op_model_lookup/domain/catalog.ts";
import { ModelSourceFailure } from "#scripts/op_model_lookup/domain/catalog.ts";
import { parseRecords } from "#scripts/op_model_lookup/infrastructure/catalog_records.ts";

const NOT_FOUND = "ERROR: `opencode` not found on PATH. Cannot list models.";
const TIMEOUT_MS = 60_000;

/** The external command this adapter runs; the composition root binds it. */
export interface ModelSourceCommand {
	readonly executable: string;
	readonly args: readonly string[];
}

/** ModelSource adapter over the local `opencode models` process. */
export class OpencodeModelSource implements ModelSource {
	readonly #command: ModelSourceCommand;

	readonly #report: (issue: ParseIssue) => void;

	constructor(command: ModelSourceCommand, report: (issue: ParseIssue) => void) {
		this.#command = command;
		this.#report = report;
	}

	/**
	 * Run the checked live command and return the valid parsed models.
	 *
	 * A missing executable, failed child execution, or timeout is raised as a
	 * ModelSourceFailure and no fallback is returned. Each skipped output line is
	 * handed to the reporter, so a partial catalog is never silent.
	 */
	fetch(): readonly Model[] {
		const result = spawnSync(this.#command.executable, [...this.#command.args], {
			encoding: "utf8",
			timeout: TIMEOUT_MS,
			maxBuffer: 32 * 1024 * 1024,
		});

		const error = result.error as NodeJS.ErrnoException | undefined;
		if (error?.code === "ENOENT") throw new ModelSourceFailure(NOT_FOUND);
		if (error?.code === "ETIMEDOUT" || result.signal !== null) {
			throw new ModelSourceFailure("ERROR: `opencode models` timed out.");
		}
		if (error !== undefined) throw new ModelSourceFailure(`ERROR: \`opencode models\` failed:\n${error.message}`);
		if (result.status !== 0) {
			throw new ModelSourceFailure(
				`ERROR: \`opencode models\` failed (exit ${String(result.status)}):\n${result.stderr ?? ""}`,
			);
		}
		const { models, issues } = parseRecords(result.stdout ?? "");
		for (const issue of issues) this.#report(issue);
		return models;
	}
}
