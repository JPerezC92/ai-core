/**
 * Unit: which bindings documents are admitted.
 *
 * One behavioral concern — a declaration the inventory contract does not allow
 * refuses the whole document before any path in it is used.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import type { BindingsDeclaration } from "#domain/synchronization/bindings.ts";
import {
	BOUND_SOURCE,
	makeBindingsDeclaration,
	makeBindingsDocument,
	makeBindingsStore,
	makeClearanceLoad,
	makeClearanceStore,
	makeLayout,
	makeSynchronizationRequest,
	SYNCHRONIZATION_BINDINGS_PATH as BINDINGS_PATH,
	SYNCHRONIZATION_DESTINATION_ROOT as DESTINATION_ROOT,
} from "#support/synchronization.factory.ts";

function verify(declared: Partial<BindingsDeclaration>) {
	const bindings = makeBindingsStore(makeBindingsDocument());
	bindings.load.mockResolvedValue({ ...makeBindingsDeclaration(), ...declared });
	const layout = makeLayout({ files: [`${DESTINATION_ROOT}/${BOUND_SOURCE}`] });
	const clearance = makeClearanceStore(makeClearanceLoad({ [BOUND_SOURCE]: { mode: "raw", unit: "development" } }));
	const clearanceModes = new ReadClearanceModes({ clearance, layout });
	return new VerifyDestinations({ bindings, clearanceModes, layout }).execute(makeSynchronizationRequest());
}

function binding(source: string, destination: string = BOUND_SOURCE) {
	return { bindings: [{ source, destinations: [destination], mode: undefined }] };
}

describe("admitting a bindings document", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	// Source: the persisted path, opt-out and unit rules of the inventory contract.
	test.each<[string, Partial<BindingsDeclaration>]>([
		["a parent-relative source", binding("../escape.md")],
		["a drive-prefixed source", binding("C:/absolute.md")],
		["a backslashed source", binding(".opencode\\agents\\herald.md")],
		["an absolute destination", binding(BOUND_SOURCE, "/absolute.md")],
		["a parent-relative opt-out", { exclude: ["../escape"] }],
		["an absolute opt-out", { exclude: ["/absolute/path"] }],
		["a backslashed opt-out", { exclude: [".agents\\skills\\op-model\\"] }],
		["the baseline as a selected unit", { units: ["baseline"] }],
		["an unknown unit", { units: ["operations"] }],
		["a repeated unit", { units: ["development", "development"] }],
		["a unit list of the wrong shape", { units: "development" }],
	])("refuses %s", async (_name, declared) => {
		expect(await verify(declared)).toEqual({
			ok: false,
			failure: { code: "invalid", message: `invalid bindings: ${BINDINGS_PATH}` },
		});
	});

	test("reads an absent opt-out list and unit list as none excluded and every unit", async () => {
		expect(await verify({ exclude: undefined, units: undefined })).toEqual({
			ok: true,
			message: "current (units: baseline, development, incident)",
		});
	});
});
