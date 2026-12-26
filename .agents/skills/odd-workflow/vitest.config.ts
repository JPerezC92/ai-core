/**
 * Vitest configuration for this package's suites.
 *
 * The end-to-end tests spawn the package's CLI. A spawned run that finishes in
 * well under a second on a development machine can exceed the runner's default
 * five-second budget on an integration runner, which is what this file exists
 * to prevent: a slow host must report a real failure, never a timeout.
 *
 * Discovery is stated because the `.e2e-spec.ts` suffix falls outside the
 * runner's default pattern, which would skip those files without any failure.
 */

import { defineConfig } from "vitest/config";

/** The budget for one spawned CLI run and for one fixture hook. */
const TIMEOUT_MS = 30_000;

export default defineConfig({
	test: {
		include: ["tests/**/*.{spec,e2e-spec}.ts"],
		testTimeout: TIMEOUT_MS,
		hookTimeout: TIMEOUT_MS,
	},
});
