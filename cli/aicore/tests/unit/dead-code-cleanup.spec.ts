/**
 * Unit: the failure-to-exit-status mapping.
 *
 * Every failure code maps to the invalid exit status.
 */

import { describe, expect, test } from "vitest";

import { EXIT_INVALID, exitStatusForFailure } from "#delivery/reporting.ts";

describe("failure reporting", () => {
	test("every failure code maps to the invalid exit status", () => {
		const codes = [
			"unavailable-configuration",
			"unsupported-editor",
			"unknown-editor",
			"invalid-destination",
		] as const;

		for (const code of codes) {
			expect(exitStatusForFailure({ code, message: `failed: ${code}` })).toBe(EXIT_INVALID);
		}
	});
});
