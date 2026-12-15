/**
 * Unit: planning one run's distribution.
 *
 * The plan is decided by the lifecycle table: a collision blocks before any
 * write, a create or update copies its source, and a managed path that left the
 * distribution becomes a deletion. The inventory the run records is the desired
 * set, whatever the disk held.
 */

import { describe, expect, test } from "vitest";

import { PlanDistribution, type DesiredEntry } from "#application/synchronization/plan-distribution.ts";
import { PlanOwnership } from "#application/synchronization/plan-ownership.ts";
import type { DestinationFiles, FilesystemLayout, SourceFiles } from "#domain/synchronization/ports.ts";

const SOURCE_ROOT = "/src";
const DESTINATION_ROOT = "/dest";

type Harness = {
	readonly managed?: readonly string[];
	readonly desired?: readonly DesiredEntry[];
	readonly sources?: Readonly<Record<string, string>>;
	readonly existing?: readonly string[];
	readonly destinationTexts?: Readonly<Record<string, string>>;
};

/** Build the planner over in-memory sources and a fixed destination. */
function build(harness: Harness) {
	const existing = new Set(harness.existing ?? []);
	const join = (root: string, relative: string) => `${root}/${relative}`;

	const sources = {
		readBytes: async (path: string) => {
			const value = harness.sources?.[path];
			return value === undefined ? null : new TextEncoder().encode(value);
		},
		readText: async (path: string) => harness.sources?.[path] ?? null,
	} as unknown as SourceFiles;

	const destinations = {
		readText: async (path: string) => harness.destinationTexts?.[path] ?? null,
	} as unknown as DestinationFiles;

	const layout = { join } as unknown as FilesystemLayout;

	const ownership = new PlanOwnership({ probe: { join, exists: async (path) => existing.has(path) } });

	return new PlanDistribution({ sources, destinations, layout, ownership }).execute({
		sourceRoot: SOURCE_ROOT,
		destinationRoot: DESTINATION_ROOT,
		managed: harness.managed ?? [],
		desired: harness.desired ?? [],
	});
}

describe("planning a distribution", () => {
	test("a desired path that already exists outside the inventory blocks the run and names every collision", async () => {
		const plan = await build({
			desired: [
				{ source: "a.md", destination: "a.md", mode: "raw" },
				{ source: "b.md", destination: "b.md", mode: "raw" },
			],
			sources: { [`${SOURCE_ROOT}/a.md`]: "A", [`${SOURCE_ROOT}/b.md`]: "B" },
			existing: [`${DESTINATION_ROOT}/a.md`, `${DESTINATION_ROOT}/b.md`],
		});

		expect(plan.kind).toBe("blocked");
		if (plan.kind !== "blocked") return;
		expect(plan.collisions.map((collision) => collision.path)).toEqual(["a.md", "b.md"]);
		expect(plan.collisions[0]?.reason).toContain("not record it as Core-owned");
	});

	test("a create copies the source and records the desired set as the inventory", async () => {
		const plan = await build({
			desired: [{ source: "a.md", destination: "a.md", mode: "raw" }],
			sources: { [`${SOURCE_ROOT}/a.md`]: "A" },
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toHaveLength(1);
		expect(plan.writes[0]?.path).toBe(`${DESTINATION_ROOT}/a.md`);
		expect(plan.deletions).toEqual([]);
		expect(plan.managed).toEqual(["a.md"]);
	});

	test("a managed path that left the distribution becomes a deletion", async () => {
		const plan = await build({
			managed: ["gone.md"],
			existing: [`${DESTINATION_ROOT}/gone.md`],
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toEqual([]);
		expect(plan.deletions).toEqual(["gone.md"]);
		expect(plan.managed).toEqual([]);
	});

	test("a retired path already absent is no operation at all", async () => {
		const plan = await build({ managed: ["absent.md"] });

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toEqual([]);
		expect(plan.deletions).toEqual([]);
		expect(plan.managed).toEqual([]);
	});

	test("a source declared as a Cursor rule is written with the always-applied frontmatter and its own text", async () => {
		const plan = await build({
			desired: [
				{
					source: "agent-contract.md",
					destination: ".cursor/rules/agent-contract.mdc",
					mode: "raw",
					format: "cursor-rule",
				},
			],
			sources: { [`${SOURCE_ROOT}/agent-contract.md`]: "# Agent contract\n\nBody.\n" },
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toHaveLength(1);
		const write = plan.writes[0];
		expect(write?.kind).toBe("text");
		if (write?.kind !== "text") return;
		expect(write.content).toBe("---\nalwaysApply: true\n---\n\n# Agent contract\n\nBody.\n");
	});

	test("a source with no declared format is copied verbatim", async () => {
		const plan = await build({
			desired: [{ source: "a.md", destination: "a.md", mode: "raw" }],
			sources: { [`${SOURCE_ROOT}/a.md`]: "# A\n" },
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes[0]?.kind).toBe("bytes");
	});

	test("a merge entry removes cleared instruction paths the run does not deliver", async () => {
		const destination = `${DESTINATION_ROOT}/.opencode/opencode.jsonc`;
		const plan = await build({
			managed: [".opencode/opencode.jsonc"],
			desired: [
				{
					source: ".opencode/opencode.jsonc",
					destination: ".opencode/opencode.jsonc",
					mode: "merge",
					omitInstructions: [".aicore/core/knowledge/incident-handling.md"],
				},
			],
			sources: {
				[`${SOURCE_ROOT}/.opencode/opencode.jsonc`]: JSON.stringify({
					instructions: [
						".aicore/core/knowledge/agent-contract.md",
						".aicore/core/knowledge/incident-handling.md",
					],
				}),
			},
			destinationTexts: { [destination]: "{}" },
			existing: [destination],
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		const write = plan.writes[0];
		expect(write?.kind).toBe("text");
		if (write?.kind !== "text") return;
		expect(JSON.parse(write.content)).toEqual({
			instructions: [".aicore/core/knowledge/agent-contract.md"],
		});
	});

	test("a desired path whose source is gone fails the plan instead of writing an empty file", async () => {
		const plan = await build({ desired: [{ source: "a.md", destination: "a.md", mode: "raw" }] });

		expect(plan.kind).toBe("failed");
		if (plan.kind !== "failed") return;
		expect(plan.failure.message).toContain("missing source");
	});
});
