/**
 * Unit: the synchronization coordinator.
 *
 * Exercises `SynchronizeDistribution.execute()` with every collaborator doubled
 * through `MockProxy` (T2, T16): collision adoption and report rendering,
 * read-phase and mutation-phase write-target guard checks, planned deletions,
 * OpenCode secret setup orchestration, and omitted-instruction filtering.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import { mock } from "vitest-mock-extended";

import { SynchronizeDistribution } from "#application/synchronize-distribution.ts";
import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { EnsureOpenCodeSecrets } from "#application/synchronization/ensure-open-code-secrets.ts";
import { PlanOpenCodeSecrets } from "#application/synchronization/plan-open-code-secrets.ts";
import type { AdoptionConfirmer, AdoptionRequest } from "#domain/ports/adoption-confirmer.ts";
import type { ConfirmRetirements } from "#application/synchronization/confirm-retirements.ts";
import type { DistributionPlan, PlanDistribution } from "#application/synchronization/plan-distribution.ts";
import type { RefuseUnsafeTargets, WriteTargetRequest } from "#application/synchronization/refuse-unsafe-targets.ts";
import type { BindingEntry, BindingsDeclaration, BindingsDocument } from "#domain/synchronization/bindings.ts";
import { drift, invalid, type SynchronizationFailure } from "#domain/synchronization/failures.ts";
import type {
	BindingsStore,
	ClearanceStore,
	DestinationFiles,
	FilesystemLayout,
	SyncReportWriter,
} from "#domain/synchronization/ports.ts";
import { makeBindingsDeclaration, makeClearanceLoad } from "#support/synchronization.factory.ts";

type Harness = {
	readonly plan?: DistributionPlan | ((call: number) => DistributionPlan);
	readonly guardRefusal?: boolean | ((request: WriteTargetRequest) => SynchronizationFailure | null);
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
	readonly bindings?: readonly BindingEntry[];
	/** Values the persisted document declares otherwise than the record above. */
	readonly declared?: Partial<BindingsDeclaration>;
	readonly existing?: readonly string[];
	readonly destinationTexts?: Readonly<Record<string, string>>;
	readonly failWriteBytesAt?: Readonly<Record<string, Error>>;
};

function build(harness: Harness = {}) {
	const written: string[] = [];
	const removed: string[] = [];
	const loaded: string[] = [];
	const saved: BindingsDocument[] = [];
	const reports: string[] = [];
	const adoptionCalls: AdoptionRequest[] = [];
	const guardRequests: WriteTargetRequest[] = [];
	const existing = new Set(harness.existing ?? []);

	const cleared = makeClearanceLoad(harness.cleared ?? { "a.md": { mode: "raw", unit: "development" } });

	const document: BindingsDocument = {
		editor: "opencode",
		exclude: [...(harness.exclude ?? [])],
		units: [...(harness.units ?? ["development", "incident"])],
		bindings: [...(harness.bindings ?? [])],
	};

	const bindings = mock<BindingsStore>();
	bindings.load.mockImplementation(async (path) => {
		loaded.push(path);
		return { ...makeBindingsDeclaration(document), ...harness.declared };
	});
	bindings.save.mockImplementation(async (_path, next) => {
		saved.push(next);
	});

	const clearance = mock<ClearanceStore>();
	clearance.load.mockResolvedValue(cleared);

	const destinations = mock<DestinationFiles>();
	destinations.readText.mockImplementation(async (path) => harness.destinationTexts?.[path] ?? null);
	destinations.writeText.mockImplementation(async (path) => {
		written.push(path);
	});
	destinations.writeBytes.mockImplementation(async (path) => {
		const failure = harness.failWriteBytesAt?.[path];
		if (failure !== undefined) {
			throw failure;
		}
		written.push(path);
	});
	destinations.remove.mockImplementation(async (path) => {
		removed.push(path);
		written.push(path);
	});

	const layout = mock<FilesystemLayout>();
	layout.join.mockImplementation((root, path) => `${root}/${path}`);
	layout.parent.mockImplementation((path) => path.slice(0, path.lastIndexOf("/")));
	layout.ensureDirectory.mockResolvedValue(undefined);
	layout.exists.mockImplementation(async (path) => existing.has(path));

	const defaultPlanned: DistributionPlan = {
		kind: "planned",
		writes: [{ kind: "bytes", path: "/dest/a.md", content: new Uint8Array() }],
		deletions: [],
		managed: ["a.md"],
	};

	const planRequests: unknown[] = [];
	let planCalls = 0;
	const plan = mock<PlanDistribution>();
	plan.execute.mockImplementation(async (request) => {
		planCalls += 1;
		planRequests.push(request);
		if (typeof harness.plan === "function") {
			return harness.plan(planCalls);
		}
		return harness.plan ?? defaultPlanned;
	});

	const confirm = mock<ConfirmRetirements>();
	confirm.execute.mockResolvedValue({ kind: "proceed" });

	const adoption = mock<AdoptionConfirmer>();
	adoption.confirm.mockImplementation(async (request) => {
		adoptionCalls.push(request);
		return harness.adoptionAccepted === true;
	});

	const report = mock<SyncReportWriter>();
	report.write.mockImplementation(async (path, text) => {
		reports.push(text);
		return harness.reportRefusal === undefined
			? { ok: true as const, path }
			: { ok: false as const, reason: harness.reportRefusal };
	});

	const guard = mock<RefuseUnsafeTargets>();
	guard.execute.mockImplementation(async (request) => {
		guardRequests.push(request);
		if (typeof harness.guardRefusal === "function") {
			return harness.guardRefusal(request);
		}
		return harness.guardRefusal === true ? drift("invalid write target: a link") : null;
	});

	const operation = new SynchronizeDistribution({
		bindings,
		clearanceModes: new ReadClearanceModes({ clearance, layout }),
		planSecrets: new PlanOpenCodeSecrets({ destinations, layout, guard }),
		ensureSecrets: new EnsureOpenCodeSecrets({ destinations, layout }),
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
		removed,
		loaded,
		saved,
		reports,
		adoptionCalls,
		guardRequests,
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

/** The inventory write every run ends with. */
const BINDINGS_WRITE = { path: "/dest/.aicore/core.yaml", kind: "file-write", owner: "bindings" };

function readPathsOf(request: WriteTargetRequest | undefined) {
	return request?.phase === "read" ? request.readPaths : undefined;
}

function mutationsOf(requests: readonly WriteTargetRequest[]) {
	return requests.flatMap((request) => (request.phase === "mutations" ? request.mutations : []));
}

function blockedThenPlanned(collisions: readonly { path: string; reason: string }[]) {
	return (call: number): DistributionPlan =>
		call === 1
			? { kind: "blocked", collisions }
			: {
					kind: "planned",
					writes: [{ kind: "bytes", path: "/dest/a.md", content: new Uint8Array() }],
					deletions: [],
					managed: ["a.md"],
				};
}

describe("the synchronization coordinator", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("a collision asks for adoption and writes nothing when declined", async () => {
		const run = build({
			plan: {
				kind: "blocked",
				collisions: [{ path: "a.md", reason: "the path already exists and is not owned" }],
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

	test("a long collision list writes the full adoption report before asking and prescribes no git or agent", async () => {
		const collisions = Array.from({ length: 21 }, (_, index) => ({
			path: `file-${String(index)}.md`,
			reason: "the path already exists and is not owned",
		}));
		const run = build({
			plan: { kind: "blocked", collisions },
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(run.reports).toHaveLength(1);
		const text = run.reports[0] ?? "";
		expect(text).toContain("# Synchronization — existing files at Core paths");
		expect(text).toContain("Destination: /dest");
		expect(text).toContain("**Outcome: awaiting your decision.**");
		expect(text).toContain("- `file-0.md` — the path already exists and is not owned");
		expect(text).toContain("- `file-20.md` — the path already exists and is not owned");
		expect(text).toContain("Each file above is replaced by the Core's version.");
		expect(text).toContain("No distributed file is created, updated or deleted.");
		expect(text).toContain("The managed-path inventory is not written.");
		expect(text.toLowerCase()).not.toContain("git ");
		expect(text.toLowerCase()).not.toContain("agent");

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
			plan: { kind: "blocked", collisions },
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

	// Source: requirements R11 and R32 of the core-synchronization feature.
	test("an unsafe report path is never written, and the collisions are still reported", async () => {
		const collisions = Array.from({ length: 21 }, (_, index) => ({
			path: `file-${String(index)}.md`,
			reason: "the path already exists and is not owned",
		}));
		const refusal =
			"invalid write target: sync report write target is a symbolic link: /dest/.aicore/sync-report.md";
		const run = build({
			plan: { kind: "blocked", collisions },
			guardRefusal: (request) =>
				request.phase === "mutations" && request.mutations[0]?.path === "/dest/.aicore/sync-report.md"
					? invalid(refusal)
					: null,
		});

		const outcome = await run.execute();

		expect(run.reports).toEqual([]);
		expect(run.adoptionCalls).toEqual([{ paths: collisions.map(({ path }) => path), reportPath: null }]);
		expect(outcome.ok ? null : outcome.failure.code).toBe("drift");
		expect(outcome.ok ? "" : outcome.failure.message).toContain(
			`file-20.md. Nothing was written. The report could not be written: ${refusal}`,
		);
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a read-phase refusal on a managed destination stops before planning, writing or saving", async () => {
		const run = build({
			bindings: [{ source: "docs/guide.md", destinations: ["docs/guide.md"], declaredMode: "raw" }],
			guardRefusal: (request) =>
				request.phase === "read" && request.readPaths[0]?.owner === "payload"
					? invalid("invalid write target: read path is not a regular file: /dest/docs/guide.md")
					: null,
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(outcome.ok ? "" : outcome.failure).toEqual({
			code: "invalid",
			message: "invalid write target: read path is not a regular file: /dest/docs/guide.md",
		});
		expect(readPathsOf(run.guardRequests[1])).toEqual([{ path: "/dest/docs/guide.md", owner: "payload" }]);
		expect(run.planRequests).toEqual([]);
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	// Source: requirement R11 of the core-synchronization feature.
	test("an unsafe bindings file is refused before it is read, planned from or written", async () => {
		const refusal = invalid(
			"invalid write target: bindings write target is a symbolic link: /dest/.aicore/core.yaml",
		);
		const run = build({
			guardRefusal: (request) =>
				request.phase === "read" && request.readPaths[0]?.path === "/dest/.aicore/core.yaml" ? refusal : null,
		});

		const outcome = await run.execute();

		expect(outcome.ok ? null : outcome.failure).toEqual(refusal);
		expect(run.loaded).toEqual([]);
		expect(run.planRequests).toEqual([]);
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

	test("a planned deletion joins the mutation preflight and is not removed when refused", async () => {
		const run = build({
			plan: { kind: "planned", writes: [], deletions: ["retired.txt"], managed: [] },
			guardRefusal: (request) =>
				request.phase === "mutations"
					? invalid("invalid write target: destination payload write target shares a source-tree file inode")
					: null,
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(mutationsOf(run.guardRequests)).toContainEqual({
			path: "/dest/retired.txt",
			kind: "file-delete",
			owner: "payload",
		});
		expect(run.removed).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("a planned OpenCode configuration validates secret read and mutation targets before writing anything", async () => {
		const run = build({
			cleared: { ".opencode/opencode.jsonc": { mode: "raw", unit: "development" } },
			plan: {
				kind: "planned",
				writes: [{ kind: "bytes", path: "/dest/.opencode/opencode.jsonc", content: new Uint8Array() }],
				deletions: [],
				managed: [".opencode/opencode.jsonc"],
			},
			destinationTexts: { "/dest/.gitignore": "local-rule\n" },
			guardRefusal: (request) =>
				request.phase === "mutations"
					? invalid("invalid write target: secret write target shares a source-tree file inode")
					: null,
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(false);
		expect(run.guardRequests.map((request) => request.phase)).toEqual(["read", "read", "read", "mutations"]);
		expect(readPathsOf(run.guardRequests[2])).toEqual([{ path: "/dest/.gitignore", owner: "secret" }]);
		expect(mutationsOf(run.guardRequests)).toEqual([
			{ path: "/dest/.opencode/opencode.jsonc", kind: "file-write", owner: "payload" },
			{ path: "/dest/.gitignore", kind: "file-write", owner: "secret" },
			{ path: "/dest/.secrets", kind: "directory-create", owner: "directory" },
			{ path: "/dest/.secrets/context7-api-key", kind: "file-write", owner: "secret" },
			BINDINGS_WRITE,
		]);
		expect(run.written).toEqual([]);
		expect(run.saved).toEqual([]);
	});

	test("an already-complete OpenCode secret setup submits no secret mutations and leaves secret paths untouched", async () => {
		const run = build({
			cleared: {},
			plan: { kind: "planned", writes: [], deletions: [], managed: [] },
			existing: ["/dest/.opencode/opencode.jsonc", "/dest/.secrets", "/dest/.secrets/context7-api-key"],
			destinationTexts: { "/dest/.gitignore": ".secrets/\n" },
		});

		const outcome = await run.execute();

		expect(outcome.ok).toBe(true);
		expect(mutationsOf(run.guardRequests)).toEqual([BINDINGS_WRITE]);
		expect(run.written).toEqual([]);
		expect(run.saved).toHaveLength(1);
	});

	test("a write-time error creating the OpenCode credential propagates after the ignore rule is written and saves no inventory", async () => {
		const eexist = Object.assign(new Error("file already exists"), { code: "EEXIST" });
		const run = build({
			cleared: {},
			plan: { kind: "planned", writes: [], deletions: [], managed: [] },
			existing: ["/dest/.opencode/opencode.jsonc", "/dest/.secrets"],
			destinationTexts: { "/dest/.gitignore": "local-rule\n" },
			failWriteBytesAt: { "/dest/.secrets/context7-api-key": eexist },
		});

		await expect(run.execute()).rejects.toBe(eexist);

		expect(mutationsOf(run.guardRequests)).toEqual([
			{ path: "/dest/.gitignore", kind: "file-write", owner: "secret" },
			{ path: "/dest/.secrets/context7-api-key", kind: "file-write", owner: "secret" },
			BINDINGS_WRITE,
		]);
		expect(run.written).toEqual(["/dest/.gitignore"]);
		expect(run.saved).toEqual([]);
	});

	// Source: the inventory contract - recorded units are read in contract order.
	test("recorded units are saved back in contract order", async () => {
		const run = build({ declared: { units: ["incident", "development"] } });

		await run.execute();

		expect(run.saved[0]?.units).toEqual(["development", "incident"]);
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
				kind: "planned",
				writes: [],
				deletions: [],
				managed: [".opencode/opencode.jsonc", "kept"],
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
