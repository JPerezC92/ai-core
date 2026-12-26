/**
 * Unit: verifying a destination's distribution state.
 *
 * The verification answers three questions only — presence, inventory
 * consistency and the pinned revision — and it never compares content or
 * writes. Each case asserts one answer.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { VerifyDestinations } from "#application/synchronization/verify-destinations.ts";
import type { DistributionUnit } from "#domain/synchronization/constants.ts";
import {
	makeBindingsDocument,
	makeBindingsStore,
	makeClearanceLoad,
	makeClearanceStore,
	makeLayout,
	makeSynchronizationRequest,
	SOURCE_ROOT,
	SYNCHRONIZATION_DESTINATION_ROOT as DESTINATION_ROOT,
} from "#support/synchronization.factory.ts";

type Harness = {
	readonly desired?: readonly string[];
	readonly managed?: readonly string[];
	readonly existing?: readonly string[];
	readonly exclude?: readonly string[];
	readonly units?: readonly DistributionUnit[];
	/** Registry records; the default clears each desired path for development. */
	readonly cleared?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
	readonly roots?: Readonly<Record<string, readonly string[]>>;
};

/** Build the verification over a doubled clearance, inventory and tree. */
function verify(harness: Harness) {
	const desired = harness.desired ?? ["a.md", "b.md"];
	const cleared =
		harness.cleared ?? Object.fromEntries(desired.map((path) => [path, { mode: "raw", unit: "development" }]));
	const layout = makeLayout({
		files: (harness.existing ?? desired).map((path) => `${DESTINATION_ROOT}/${path}`),
		...(harness.roots === undefined ? {} : { roots: harness.roots }),
	});
	const bindings = makeBindingsStore(
		makeBindingsDocument({
			exclude: [...(harness.exclude ?? [])],
			bindings: (harness.managed ?? desired).map((path) => ({
				source: path,
				destinations: [path],
				declaredMode: "raw" as const,
			})),
		}),
	);
	const clearance = makeClearanceStore(makeClearanceLoad(cleared));
	const clearanceModes = new ReadClearanceModes({ clearance, layout });

	return new VerifyDestinations({ bindings, clearanceModes, layout }).execute(
		makeSynchronizationRequest({
			editor: "opencode",
			...(harness.units === undefined ? {} : { units: harness.units }),
		}),
	);
}

describe("verifying a destination", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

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

/** A registry with one record per unit, two of them directory roots. */
const UNIT_REGISTRY = {
	"agent-rules.md": { mode: "raw", unit: "baseline" },
	"skills/review/": { mode: "raw", unit: "development" },
	"skills/incident/": { mode: "raw", unit: "incident" },
};

const UNIT_ROOTS = {
	[`${SOURCE_ROOT}/skills/review`]: ["SKILL.md"],
	[`${SOURCE_ROOT}/skills/incident`]: ["SKILL.md"],
};

describe("verifying a unit selection", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("the baseline is required whatever is selected", async () => {
		const outcome = await verify({
			cleared: UNIT_REGISTRY,
			roots: UNIT_ROOTS,
			units: [],
			existing: [],
			managed: [],
		});

		expect(outcome.ok ? "" : outcome.failure.message).toBe(
			`missing managed file: ${DESTINATION_ROOT}/agent-rules.md`,
		);
	});

	test("a unit that was not selected is not required, files under its root included", async () => {
		const delivered = ["agent-rules.md", "skills/review/SKILL.md"];

		const narrowed = await verify({
			cleared: UNIT_REGISTRY,
			roots: UNIT_ROOTS,
			units: ["development"],
			existing: delivered,
			managed: delivered,
		});
		const full = await verify({
			cleared: UNIT_REGISTRY,
			roots: UNIT_ROOTS,
			units: ["development", "incident"],
			existing: delivered,
			managed: delivered,
		});

		expect(narrowed).toEqual({ ok: true, message: "current (units: baseline, development)" });
		expect(full.ok ? "" : full.failure.message).toBe(
			`missing managed file: ${DESTINATION_ROOT}/skills/incident/SKILL.md`,
		);
	});
});
