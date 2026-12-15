/**
 * Unit: the synchronization coordinator.
 *
 * Two boundaries the coordinator owns: a plan that reports collisions asks for
 * adoption and writes nothing when declined, and an unsafe write target is
 * refused before the first write. A confirmed adoption replaces the colliding
 * files and records them.
 */

import { describe, expect, test } from "vitest";

import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";
import type { AdoptionConfirmer, AdoptionRequest } from "#application/synchronization/confirm-adoption.ts";
import type { ConfirmRetirements } from "#application/synchronization/confirm-retirements.ts";
import type { PlanDistribution } from "#application/synchronization/plan-distribution.ts";
import type { BindingsDocument } from "#domain/synchronization/bindings.ts";
import { parseClearanceDocument } from "#domain/synchronization/clearance.ts";
import { drift } from "#domain/synchronization/failures.ts";
import type {
	BindingsStore,
	ClearanceStore,
	DestinationFiles,
	FilesystemLayout,
	WriteTargetGuard,
} from "#domain/synchronization/ports.ts";

type Harness = {
	readonly plan?: unknown;
	readonly guardRefusal?: boolean;
	/** Whether the adoption question is answered yes. */
	readonly adoptionAccepted?: boolean;
	/** Whether the report destination refuses the write. */
	readonly reportRefusal?: string;
	/** Registry records this case reads; the default clears one development file. */
	readonly cleared?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
	/** Units the inventory records. */
	readonly units?: readonly ("development" | "incident")[];
	/** Destination exclusions the inventory records. */
	readonly exclude?: readonly string[];
};

/** Build the coordinator over fakes that record every effect. */
function build(harness: Harness = {}) {
	const written: string[] = [];
	const saved: BindingsDocument[] = [];
	const reports: string[] = [];
	const adoptionCalls: AdoptionRequest[] = [];

	const parsed = parseClearanceDocument({
		schema: 2,
		cleared: harness.cleared ?? { "a.md": { mode: "raw", unit: "development" } },
	});
	if (!parsed.ok) {
		throw new Error("the fixture clearance must parse");
	}

	const document: BindingsDocument = {
		editor: "opencode",
		exclude: [...(harness.exclude ?? [])],
		units: [...(harness.units ?? ["development", "incident"])],
		bindings: [],
	};

	const bindings = {
		load: async () => document,
		save: async (_path: string, next: BindingsDocument) => {
			saved.push(next);
		},
	} as unknown as BindingsStore;

	const clearance = {
		load: async () => ({ entries: parsed.entries, exists: true, reason: null }),
	} as unknown as ClearanceStore;

	const destinations = {
		writeText: async (path: string) => {
			written.push(path);
		},
		writeBytes: async (path: string) => {
			written.push(path);
		},
		remove: async (path: string) => {
			written.push(path);
		},
	} as unknown as DestinationFiles;

	const layout = {
		join: (root: string, path: string) => `${root}/${path}`,
		parent: (path: string) => path.slice(0, path.lastIndexOf("/")),
		ensureDirectory: async () => undefined,
		exists: async () => false,
	} as unknown as FilesystemLayout;

	const planned = {
		kind: "planned" as const,
		writes: [{ kind: "bytes" as const, path: "/dest/a.md", content: new Uint8Array() }],
		deletions: [],
		managed: ["a.md"],
	};

	const planRequests: unknown[] = [];
	const innerPlan = (harness.plan ?? {
		execute: async () => planned,
	}) as PlanDistribution;
	const plan = {
		execute: async (request: unknown) => {
			planRequests.push(request);
			return innerPlan.execute(request as Parameters<PlanDistribution["execute"]>[0]);
		},
	} as PlanDistribution;

	const confirm = { execute: async () => ({ kind: "proceed" }) } as unknown as ConfirmRetirements;
	const adoption = {
		confirm: async (request: AdoptionRequest) => {
			adoptionCalls.push(request);
			return harness.adoptionAccepted === true;
		},
	} as AdoptionConfirmer;
	const report = {
		write: async (_root: string, text: string) => {
			reports.push(text);
			return harness.reportRefusal === undefined
				? { ok: true as const, path: "/dest/.aicore/sync-report.md" }
				: { ok: false as const, reason: harness.reportRefusal };
		},
	};
	const guard = {
		refuse: async () => (harness.guardRefusal === true ? drift("invalid write target: a link") : null),
	} as unknown as WriteTargetGuard;

	const operation = new SynchronizeDistribution({
		bindings,
		clearance,
		destinations,
		layout,
		guard,
		plan,
		confirm,
		adoption,
		report,
	});

	return {
		execute: () =>
			operation.execute({
				bindingsPath: "/dest/.aicore/core.yaml",
				sourceRoot: "/src",
				destinationRoot: "/dest",
				editor: "opencode",
			}),
		written,
		saved,
		reports,
		adoptionCalls,
		planned,
		planRequests,
		calls: (requestedUnits?: readonly ("development" | "incident")[]) =>
			operation.execute({
				bindingsPath: "/dest/.aicore/core.yaml",
				sourceRoot: "/src",
				destinationRoot: "/dest",
				editor: "opencode",
				...(requestedUnits === undefined ? {} : { units: requestedUnits }),
			}),
	};
}

/** A plan that reports collisions first and plans the adopted set second. */
function blockedThenPlanned(collisions: readonly { path: string; reason: string }[]) {
	let calls = 0;
	return {
		execute: async () => {
			calls += 1;
			return calls === 1
				? { kind: "blocked" as const, collisions }
				: {
						kind: "planned" as const,
						writes: [{ kind: "bytes" as const, path: "/dest/a.md", content: new Uint8Array() }],
						deletions: [],
						managed: ["a.md"],
					};
		},
	};
}

describe("the synchronization coordinator", () => {
	test("a collision asks for adoption and writes nothing when declined", async () => {
		const run = build({
			plan: {
				execute: async () => ({
					kind: "blocked",
					collisions: [{ path: "a.md", reason: "the path already exists and is not owned" }],
				}),
			},
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(outcome.ok ? "" : outcome.failure.message).toContain("adoption declined");
		expect(outcome.ok ? "" : outcome.failure.message).toContain("a.md");
		expect(run.adoptionCalls).toHaveLength(1);
		expect(run.adoptionCalls[0]?.paths).toEqual(["a.md"]);
		expect(run.adoptionCalls[0]?.reportPath).toBeNull();
		expect(run.reports).toEqual([]);
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a long collision list is written to the report before the question", async () => {
		const collisions = Array.from({ length: 21 }, (_, index) => ({
			path: `file-${String(index)}.md`,
			reason: "the path already exists and is not owned",
		}));
		const run = build({
			plan: { execute: async () => ({ kind: "blocked", collisions }) },
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(run.reports).toHaveLength(1);
		expect(run.adoptionCalls[0]?.reportPath).toBe("/dest/.aicore/sync-report.md");
		expect(outcome.ok ? "" : outcome.failure.message).toContain("Report: /dest/.aicore/sync-report.md");
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a confirmed adoption replaces the colliding files and records them", async () => {
		const run = build({
			plan: blockedThenPlanned([{ path: "a.md", reason: "the path already exists and is not owned" }]),
			adoptionAccepted: true,
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(true);
		expect(run.written).toEqual(["/dest/a.md"]);
		expect(run.saved).toHaveLength(1);
		expect(run.saved[0]?.bindings.map((entry) => entry.destinations)).toEqual([["a.md"]]);
	});

	test("a report that cannot be written still names the collision count and the failure", async () => {
		const collisions = Array.from({ length: 21 }, (_, index) => ({
			path: `file-${String(index)}.md`,
			reason: "the path already exists and is not owned",
		}));
		const run = build({
			plan: { execute: async () => ({ kind: "blocked", collisions }) },
			reportRefusal: "EACCES: permission denied, open '/dest/.aicore/sync-report.md'",
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		const message = outcome.ok ? "" : outcome.failure.message;
		expect(message).toContain("adoption declined on 21 path(s)");
		expect(message).toContain("could not be written");
		expect(message).toContain("EACCES");
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("an unsafe write target is refused before the first write or inventory save", async () => {
		const run = build({ guardRefusal: true });

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(outcome.ok ? "" : outcome.failure.message).toContain("invalid write target");
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a validated plan writes, records the desired set and pins the revision", async () => {
		const run = build();

		const outcome = await run.execute();

		expect(outcome.ok).toBe(true);
		expect(run.written).toEqual(["/dest/a.md"]);
		expect(run.saved).toHaveLength(1);
		expect(run.saved[0]?.bindings.map((entry) => entry.destinations)).toEqual([["a.md"]]);
	});

	test("a merge configuration receives every cleared path the run does not deliver as an omitted instruction", async () => {
		const run = build({
			cleared: {
				".opencode/opencode.jsonc": { mode: "merge", unit: "baseline" },
				kept: { mode: "raw", unit: "development" },
				incident: { mode: "raw", unit: "incident" },
				excluded: { mode: "raw", unit: "development" },
			},
			exclude: ["excluded"],
			plan: {
				execute: async () => ({
					kind: "planned" as const,
					writes: [],
					deletions: [],
					managed: [".opencode/opencode.jsonc", "kept"],
				}),
			},
		});

		const outcome = await run.calls(["development"]);

		expect(outcome.ok).toBe(true);
		const request = run.planRequests[0] as {
			desired?: readonly { source: string; omitInstructions?: readonly string[] }[];
		};
		const merge = request.desired?.find((entry) => entry.source === ".opencode/opencode.jsonc");
		expect([...(merge?.omitInstructions ?? [])].sort()).toEqual(["excluded", "incident"]);
	});
});
