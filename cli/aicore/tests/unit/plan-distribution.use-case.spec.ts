/**
 * Unit: planning one run's distribution.
 *
 * The ownership collaborator classifies every path; `PlanDistribution` decides
 * the resulting plan from those classifications — blocking on collisions,
 * copying or transforming each create/update, collecting deletions, and
 * recording the desired destinations as the next managed inventory.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import { mock } from "vitest-mock-extended";

import { PlanDistribution, type DesiredEntry } from "#application/synchronization/plan-distribution.ts";
import type { PlanOwnership } from "#application/synchronization/plan-ownership.ts";
import type { ClassifiedPath } from "#domain/synchronization/lifecycle.ts";
import type { DestinationFiles, FilesystemLayout, SourceFiles } from "#domain/synchronization/ports.ts";

const SOURCE_ROOT = "/src";
const DESTINATION_ROOT = "/dest";

type Harness = {
	readonly managed?: readonly string[];
	readonly desired?: readonly DesiredEntry[];
	readonly classified: readonly ClassifiedPath[];
	readonly sources?: Readonly<Record<string, string>>;
	readonly destinationTexts?: Readonly<Record<string, string>>;
};

async function planWith(harness: Harness) {
	const join = (root: string, relative: string) => `${root}/${relative}`;

	const sources = mock<SourceFiles>();
	sources.readBytes.mockImplementation(async (path: string) => {
		const value = harness.sources?.[path];
		return value === undefined ? null : new TextEncoder().encode(value);
	});
	sources.readText.mockImplementation(async (path: string) => harness.sources?.[path] ?? null);

	const destinations = mock<DestinationFiles>();
	destinations.readText.mockImplementation(async (path: string) => harness.destinationTexts?.[path] ?? null);

	const layout = mock<FilesystemLayout>();
	layout.join.mockImplementation(join);

	const ownership = mock<PlanOwnership>();
	ownership.execute.mockResolvedValue([...harness.classified]);

	const plan = await new PlanDistribution({ sources, destinations, layout, ownership }).execute({
		sourceRoot: SOURCE_ROOT,
		destinationRoot: DESTINATION_ROOT,
		managed: harness.managed ?? [],
		desired: harness.desired ?? [],
	});

	return { plan, ownership };
}

const MCP_SOURCE = {
	mcp: {
		servers: {
			"shared-tool": { command: ["npx", "shared-tool"] },
			"source-only": { command: ["node", "local.mjs"] },
		},
	},
};

const CONFIG = ".opencode/opencode.jsonc";

/** The configuration an update of the merge-mode entry writes. */
async function mergedWith(input: {
	readonly source: object;
	readonly destination: object;
	readonly omitInstructions?: readonly string[];
	readonly omitMcpServers?: readonly string[];
}): Promise<unknown> {
	const { plan } = await planWith({
		managed: [CONFIG],
		desired: [
			{
				source: CONFIG,
				destination: CONFIG,
				mode: "merge",
				omitInstructions: input.omitInstructions ?? [],
				omitMcpServers: input.omitMcpServers ?? [],
			},
		],
		classified: [{ path: CONFIG, managed: true, desired: true, exists: true, operation: "update" }],
		sources: { [`${SOURCE_ROOT}/${CONFIG}`]: JSON.stringify(input.source) },
		destinationTexts: { [`${DESTINATION_ROOT}/${CONFIG}`]: JSON.stringify(input.destination) },
	});
	const write = plan.kind === "planned" ? plan.writes[0] : undefined;
	return write?.kind === "text" ? JSON.parse(write.content) : plan;
}

describe("planning a distribution", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("a collision reported by ownership blocks the run and names every collision", async () => {
		const { plan, ownership } = await planWith({
			desired: [
				{ source: "a.md", destination: "a.md", mode: "raw" },
				{ source: "b.md", destination: "b.md", mode: "raw" },
			],
			classified: [
				{ path: "a.md", managed: false, desired: true, exists: true, operation: "collision" },
				{ path: "b.md", managed: false, desired: true, exists: true, operation: "collision" },
			],
			sources: { [`${SOURCE_ROOT}/a.md`]: "A", [`${SOURCE_ROOT}/b.md`]: "B" },
		});

		expect(ownership.execute).toHaveBeenCalledWith({
			destinationRoot: DESTINATION_ROOT,
			managed: [],
			desired: ["a.md", "b.md"],
		});
		expect(plan.kind).toBe("blocked");
		if (plan.kind !== "blocked") return;
		expect(plan.collisions.map((collision) => collision.path)).toEqual(["a.md", "b.md"]);
		expect(plan.collisions[0]?.reason).toContain("not record it as Core-owned");
	});

	test("a create copies the source and records the desired set as the inventory", async () => {
		const { plan } = await planWith({
			desired: [{ source: "a.md", destination: "a.md", mode: "raw" }],
			classified: [{ path: "a.md", managed: false, desired: true, exists: false, operation: "create" }],
			sources: { [`${SOURCE_ROOT}/a.md`]: "A" },
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toHaveLength(1);
		expect(plan.writes[0]?.path).toBe(`${DESTINATION_ROOT}/a.md`);
		expect(plan.deletions).toEqual([]);
		expect(plan.managed).toEqual(["a.md"]);
	});

	test("a managed path classified as delete becomes a planned deletion", async () => {
		const { plan } = await planWith({
			managed: ["gone.md"],
			classified: [{ path: "gone.md", managed: true, desired: false, exists: true, operation: "delete" }],
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toEqual([]);
		expect(plan.deletions).toEqual(["gone.md"]);
		expect(plan.managed).toEqual([]);
	});

	test("a retired path classified as none produces no writes or deletions", async () => {
		const { plan } = await planWith({
			managed: ["absent.md"],
			classified: [{ path: "absent.md", managed: true, desired: false, exists: false, operation: "none" }],
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes).toEqual([]);
		expect(plan.deletions).toEqual([]);
		expect(plan.managed).toEqual([]);
	});

	test("a source declared as a Cursor rule is written with the always-applied frontmatter and its own text", async () => {
		const { plan } = await planWith({
			desired: [
				{
					source: "agent-contract.md",
					destination: ".cursor/rules/agent-contract.mdc",
					mode: "raw",
					format: "cursor-rule",
				},
			],
			classified: [
				{
					path: ".cursor/rules/agent-contract.mdc",
					managed: false,
					desired: true,
					exists: false,
					operation: "create",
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
		const { plan } = await planWith({
			desired: [{ source: "a.md", destination: "a.md", mode: "raw" }],
			classified: [{ path: "a.md", managed: false, desired: true, exists: false, operation: "create" }],
			sources: { [`${SOURCE_ROOT}/a.md`]: "# A\n" },
		});

		expect(plan.kind).toBe("planned");
		if (plan.kind !== "planned") return;
		expect(plan.writes[0]?.kind).toBe("bytes");
	});

	test("a merge entry removes cleared instruction paths the run does not deliver", async () => {
		const destination = `${DESTINATION_ROOT}/.opencode/opencode.jsonc`;
		const { plan } = await planWith({
			managed: [".opencode/opencode.jsonc"],
			desired: [
				{
					source: ".opencode/opencode.jsonc",
					destination: ".opencode/opencode.jsonc",
					mode: "merge",
					omitInstructions: [".aicore/core/knowledge/incident-handling.md"],
				},
			],
			classified: [
				{ path: ".opencode/opencode.jsonc", managed: true, desired: true, exists: true, operation: "update" },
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

	test("a merge into an existing configuration drops the omitted instruction and keeps destination-only keys", async () => {
		const merged = await mergedWith({
			source: { instructions: ["a.md", "b.md", "c.md"], theme: "dark" },
			destination: { instructions: ["local.md"], destinationOnly: true },
			omitInstructions: ["b.md"],
		});

		expect(merged).toEqual({ instructions: ["a.md", "c.md"], destinationOnly: true, theme: "dark" });
	});

	test("a destination without mcp receives the source servers minus the omitted names", async () => {
		const merged = await mergedWith({ source: MCP_SOURCE, destination: {}, omitMcpServers: ["source-only"] });

		expect(merged).toEqual({ mcp: { servers: { "shared-tool": { command: ["npx", "shared-tool"] } } } });
	});

	test("an existing servers object skips omitted source servers and keeps destination-only servers", async () => {
		const merged = await mergedWith({
			source: MCP_SOURCE,
			destination: {
				mcp: {
					servers: {
						"shared-tool": { command: ["npx", "old"] },
						"destination-only": { command: ["custom"] },
					},
				},
			},
			omitMcpServers: ["source-only"],
		});

		expect(merged).toEqual({
			mcp: {
				servers: {
					"shared-tool": { command: ["npx", "shared-tool"] },
					"destination-only": { command: ["custom"] },
				},
			},
		});
	});

	test("a desired path whose source is gone fails the plan instead of writing an empty file", async () => {
		const { plan } = await planWith({
			desired: [{ source: "a.md", destination: "a.md", mode: "raw" }],
			classified: [{ path: "a.md", managed: false, desired: true, exists: false, operation: "create" }],
		});

		expect(plan.kind).toBe("failed");
		if (plan.kind !== "failed") return;
		expect(plan.failure.message).toContain("missing source");
	});
});
