/**
 * Unit: verifying a destination's distribution state.
 *
 * The verification answers three questions only — presence, inventory
 * consistency and the pinned revision — and it never compares content or
 * writes. Each case asserts one answer.
 */

import { describe, expect, test } from "vitest";

import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import { parseClearanceDocument } from "#infrastructure/adapters/clearance-document.ts";
import type { BindingsDocument } from "#domain/synchronization/bindings.ts";
import type { BindingsStore, ClearanceStore, FilesystemLayout } from "#domain/synchronization/ports.ts";

const SOURCE_ROOT = "/src";
const DESTINATION_ROOT = "/dest";
const BINDINGS_PATH = "/dest/.aicore/core.yaml";

type Harness = {
	readonly desired?: readonly string[];
	readonly managed?: readonly string[];
	readonly existing?: readonly string[];
	readonly exclude?: readonly string[];
	readonly revision?: string;
};

/** Build the verification over an in-memory clearance, inventory and tree. */
function verify(harness: Harness) {
	const desired = harness.desired ?? ["a.md", "b.md"];
	const existing = new Set((harness.existing ?? desired).map((path) => `${DESTINATION_ROOT}/${path}`));

	const parsed = parseClearanceDocument({
		schema: 2,
		cleared: Object.fromEntries(desired.map((path) => [path, { mode: "raw", unit: "development" }])),
	});
	if (!parsed.ok) {
		throw new Error("the fixture clearance must parse");
	}

	const document: BindingsDocument = {
		editor: "opencode",
		exclude: [...(harness.exclude ?? [])],
		units: ["development", "incident"],
		bindings: (harness.managed ?? desired).map((path) => ({
			source: path,
			destinations: [path],
			declaredMode: "raw" as const,
		})),
	};

	const bindings = { load: async () => document } as unknown as BindingsStore;
	const clearance = {
		load: async () => ({ entries: parsed.entries, exists: true, reason: null }),
	} as unknown as ClearanceStore;
	const layout = {
		join: (root: string, path: string) => `${root}/${path}`,
		isFile: async (path: string) => existing.has(path),
		enumerateFilesUnder: async () => [],
	} as unknown as FilesystemLayout;

	const clearanceModes = new ReadClearanceModes({ clearance, layout });

	return new VerifyDestinations({ bindings, clearanceModes, layout }).execute({
		sourceRoot: SOURCE_ROOT,
		destinationRoot: DESTINATION_ROOT,
		bindingsPath: BINDINGS_PATH,
		editor: "opencode",
	});
}

describe("verifying a destination", () => {
	test("a complete distribution at the pinned revision is current", async () => {
		const outcome = await verify({});

		expect(outcome).toEqual({ ok: true, message: "current (units: baseline, development, incident)" });
	});

	test("a desired path that is absent is reported by its exact path", async () => {
		const outcome = await verify({ existing: ["a.md"] });

		expect(outcome.ok).toBe(false);
		expect(outcome.ok ? "" : outcome.failure.message).toContain(`missing managed file: ${DESTINATION_ROOT}/b.md`);
	});

	test("a managed path the distribution no longer contains is reported", async () => {
		const outcome = await verify({ managed: ["a.md", "b.md", "retired.md"] });

		expect(outcome.ok).toBe(false);
		expect(outcome.ok ? "" : outcome.failure.message).toContain("managed path no longer distributed: retired.md");
	});

	test("an excluded source is neither required nor reported as a retired managed path", async () => {
		const outcome = await verify({
			desired: ["a.md", "b.md"],
			existing: ["a.md"],
			managed: ["a.md"],
			exclude: ["b.md"],
		});

		expect(outcome).toEqual({ ok: true, message: "current (units: baseline, development, incident)" });
	});
});
