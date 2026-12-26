/**
 * End to end: a durable feature catalog passes the ODD feature-file validator
 * CLI, which derives each file's status from its own ticks (T5).
 *
 * The catalog is built in a disposable directory, so the verdict never depends
 * on the documents this checkout happens to hold (T18). The repository's own
 * `odd/features/` is validated by the `verify:full` script.
 */

import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { CHECKOUT } from "#support/aicore-cli.e2e-harness.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeFeatureDocument } from "#support/feature-catalog.factory.ts";

const VALIDATOR_SCRIPT = join(CHECKOUT, ".agents", "skills", "odd-workflow", "scripts", "validate_feature_file.ts");

describe("durable feature catalog", () => {
	test("every file of a catalog is reported with the status its ticks derive", async () => {
		const { root, prefix } = await createTemporaryRoot("aicore-feature-catalog-");
		try {
			await writeFile(join(root, "achieved.md"), makeFeatureDocument("achieved", [true, true]), "utf8");
			await writeFile(join(root, "not-started.md"), makeFeatureDocument("not started", [false, false]), "utf8");
			await writeFile(join(root, "partial.md"), makeFeatureDocument("partial", [true, false]), "utf8");

			const run = spawnSync(process.execPath, [VALIDATOR_SCRIPT, root], { cwd: CHECKOUT, encoding: "utf8" });

			expect(run.stderr).toBe("");
			expect(run.status, run.stdout).toBe(0);
			expect(run.stdout).toBe(
				[
					`ok ${join(root, "achieved.md")} — status: achieved`,
					`ok ${join(root, "not-started.md")} — status: not started`,
					`ok ${join(root, "partial.md")} — status: partial`,
					"",
				].join("\n"),
			);
		} finally {
			await disposeTemporaryRoot(root, prefix);
		}
	});
});
