/**
 * Unit: the synchronization coordinator.
 *
 * Two boundaries the coordinator owns: a plan that reports collisions writes the
 * report and nothing else, and an unsafe write target is refused before the
 * first write. Both stop the run without touching the destination or the
 * inventory.
 */

import { describe, expect, test } from "vitest";

import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";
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

const REVISION = "0123456789abcdef0123456789abcdef01234567";

type Harness = {
	readonly plan?: unknown;
	readonly guardRefusal?: boolean;
	/** Whether the report destination refuses the write. */
	readonly reportRefusal?: string;
};

/** Build the coordinator over fakes that record every effect. */
function build(harness: Harness = {}) {
	const written: string[] = [];
	const saved: BindingsDocument[] = [];
	const reports: string[] = [];

	const parsed = parseClearanceDocument({ schema: 1, cleared: { "a.md": { mode: "raw" } } });
	if (!parsed.ok) {
		throw new Error("the fixture clearance must parse");
	}

	const document: BindingsDocument = {
		coreRevision: null,
		editor: "opencode",
		exclude: [],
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

	const plan = (harness.plan ?? {
		execute: async () => ({
			kind: "planned",
			writes: [{ kind: "bytes", path: "/dest/a.md", content: new Uint8Array() }],
			deletions: [],
			managed: ["a.md"],
		}),
	}) as PlanDistribution;

	const confirm = { execute: async () => ({ kind: "proceed" }) } as unknown as ConfirmRetirements;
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
		report,
	});

	return {
		execute: () =>
			operation.execute({
				bindingsPath: "/dest/.aicore/core.yaml",
				sourceRoot: "/src",
				destinationRoot: "/dest",
				sourceRevision: REVISION,
				editor: "opencode",
			}),
		written,
		saved,
		reports,
	};
}

describe("the synchronization coordinator", () => {
	test("a collision block writes only the report and names its path", async () => {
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
		expect(outcome.ok ? "" : outcome.failure.message).toContain("ownership collision");
		expect(outcome.ok ? "" : outcome.failure.message).toContain("/dest/.aicore/sync-report.md");
		expect(run.reports).toHaveLength(1);
		expect(run.reports[0]).toContain("`a.md`");
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a report that cannot be written still names every collision and the failure", async () => {
		const run = build({
			plan: {
				execute: async () => ({
					kind: "blocked",
					collisions: [
						{ path: "a.md", reason: "the path already exists and is not owned" },
						{ path: "b.md", reason: "the path already exists and is not owned" },
					],
				}),
			},
			reportRefusal: "EACCES: permission denied, open '/dest/.aicore/sync-report.md'",
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		const message = outcome.ok ? "" : outcome.failure.message;
		// The diagnostic the report would have carried survives the report's failure.
		expect(message).toContain("ownership collision on 2 path(s)");
		expect(message).toContain("a.md");
		expect(message).toContain("b.md");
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
		expect(run.saved[0]?.coreRevision).toBe(REVISION);
		expect(run.saved[0]?.bindings.map((entry) => entry.destinations)).toEqual([["a.md"]]);
	});
});
