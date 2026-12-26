/**
 * Unit: which clearance registries are admitted.
 *
 * One behavioral concern — a declaration the registry contract does not allow
 * refuses the whole registry, with the reason the operator reads.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { ReadClearanceModes } from "#application/synchronization/clearance-modes.ts";
import { makeClearanceLoad, makeClearanceStore, makeLayout, SOURCE_ROOT } from "#support/synchronization.factory.ts";

const RULE = ".aicore/core/knowledge/agent-contract.md";
const CONFIGURATION = ".opencode/opencode.jsonc";

function admit(cleared: Readonly<Record<string, Readonly<Record<string, unknown>>>>) {
	const clearance = makeClearanceStore(makeClearanceLoad(cleared));
	return new ReadClearanceModes({ clearance, layout: makeLayout() }).execute(SOURCE_ROOT, "opencode");
}

/** A record naming a destination for each editor. */
function delivered(destination: string, cursor: Readonly<Record<string, unknown>>) {
	return { mode: "raw", unit: "development", editors: { opencode: { destination }, cursor } };
}

describe("admitting a clearance registry", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	// Source: requirement R35 of the core-synchronization feature (distribution units).
	test.each([
		[
			"notes.md",
			{ mode: "raw" },
			"cleared record for notes.md declares no unit; requires unit in baseline, development, incident",
		],
		[
			"notes.md",
			{ mode: "raw", unit: "operations" },
			'cleared record for notes.md declares an unknown unit: "operations"; requires unit in baseline, development, incident',
		],
		[
			"skills/",
			{ mode: "raw" },
			"cleared record for skills/ declares no unit; requires unit in baseline, development, incident",
		],
		[
			"notes.md",
			{ mode: "raw", unit: "baseline", omit_mcp_servers: ["local-only"] },
			"cleared record for notes.md may name omit_mcp_servers only in merge mode",
		],
		[
			CONFIGURATION,
			{ mode: "merge", unit: "baseline", omit_mcp_servers: "local-only" },
			`cleared record for ${CONFIGURATION} has an invalid omit_mcp_servers list`,
		],
		[
			CONFIGURATION,
			{ mode: "merge", unit: "baseline", omit_mcp_servers: ["local-only", ""] },
			`cleared record for ${CONFIGURATION} has an invalid omit_mcp_servers list`,
		],
		[
			CONFIGURATION,
			{ mode: "merge", unit: "development", editors: { opencode: { destination: CONFIGURATION } } },
			`cleared record for ${CONFIGURATION} does not name every editor: cursor`,
		],
		[
			RULE,
			delivered(RULE, { destination: ".cursor/rules/agent-contract.mdc", format: "mdc" }),
			`cleared record for ${RULE} declares an unknown cursor delivery format: mdc`,
		],
		[
			"docs/",
			delivered("docs/", { destination: "docs-cursor/", format: "cursor-rule" }),
			"cleared record for docs/ declares a directory root that cannot carry a cursor rule format",
		],
	])("refuses %s declared as %j", async (path, record, reason) => {
		const read = await admit({ [path]: record });

		expect(read.entries).toBeNull();
		expect(read.exists).toBe(true);
		expect(read.reason).toBe(reason);
	});

	test("admits omitted MCP servers on a merge record and defaults them to none", async () => {
		const read = await admit({
			[CONFIGURATION]: { mode: "merge", unit: "baseline", omit_mcp_servers: ["local-only"] },
			"other.jsonc": { mode: "merge", unit: "baseline" },
		});

		expect(read.entries?.get(CONFIGURATION)).toMatchObject({ omitMcpServers: ["local-only"] });
		expect(read.entries?.get("other.jsonc")).toMatchObject({ omitMcpServers: [] });
	});

	test("admits a record that names every editor, omissions included", async () => {
		const read = await admit({ [RULE]: delivered(RULE, { omitted: true }) });

		expect(read.entries?.get(RULE)?.editors?.get("opencode")).toEqual({ kind: "delivered", destination: RULE });
		expect(read.entries?.get(RULE)?.editors?.get("cursor")).toEqual({ kind: "omitted" });
	});
});
