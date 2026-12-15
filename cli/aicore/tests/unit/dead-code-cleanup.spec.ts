/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes symbols and modules that no
 * caller reaches. These assertions observe the remaining public interfaces so a
 * removed export or getter cannot quietly return.
 */

import { describe, expect, test } from "vitest";

import * as clearanceModes from "#application/synchronization/clearance-modes.ts";
import { EXIT_INVALID, exitStatusForFailure } from "#delivery/reporting.ts";
import * as bindings from "#domain/synchronization/bindings.ts";
import * as clearance from "#domain/synchronization/clearance.ts";
import * as paths from "#domain/synchronization/paths.ts";
import { LocalJsonSelectionStore } from "#infrastructure/selection-store.ts";

describe("zero-caller synchronization exports", () => {
	test("removed helpers are absent from their modules", () => {
		expect("sourceFacts" in clearanceModes).toBe(false);
		expect("duplicatedDestinations" in bindings).toBe(false);
		expect("destinationDrift" in bindings).toBe(false);
		expect("declaredModeFor" in clearance).toBe(false);
		expect("deliveryDeclaredFor" in clearance).toBe(false);
		expect("parentDirectory" in paths).toBe(false);
	});

	test("the selection store exposes no reader for its internal path", () => {
		const store = new LocalJsonSelectionStore("/unused-checkout-root");

		expect(Object.getOwnPropertyDescriptor(LocalJsonSelectionStore.prototype, "path")).toBeUndefined();
		expect("path" in store).toBe(false);
	});

	test("every remaining failure code still maps to the invalid exit status", () => {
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
