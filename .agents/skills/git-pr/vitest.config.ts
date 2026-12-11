/**
 * Vitest configuration for this package's suites.
 *
 * The end-to-end tests spawn the package's CLI. A spawned run that finishes in
 * well under a second on a development machine can exceed the runner's default
 * five-second budget on an integration runner, which is what this file exists
 * to prevent: a slow host must report a real failure, never a timeout. Only the
 * budgets are stated here; test discovery stays at the runner's default so this
 * file cannot silently narrow which tests run.
 */

import { defineConfig } from "vitest/config";

/** The budget for one spawned CLI run and for one fixture hook. */
const TIMEOUT_MS = 30_000;

export default defineConfig({
	test: {
		testTimeout: TIMEOUT_MS,
		hookTimeout: TIMEOUT_MS,
	},
});
