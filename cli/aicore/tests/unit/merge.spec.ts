/**
 * Unit: the OpenCode configuration merge filters undelivered instructions and omitted MCP servers.
 *
 * A cleared path left out by unit selection or a destination exclusion is never
 * delivered, and a source-only MCP server named in `omit_mcp_servers` is never
 * shipped to destinations. Both filters feed `mergeTopLevel` and `isMerged`, so a
 * write is never followed by drift.
 */

import { describe, expect, test } from "vitest";

import { isMerged, mergeTopLevel } from "#domain/synchronization/merge.ts";
import { parseJsoncObject } from "#domain/synchronization/jsonc.ts";

const SOURCE = `{
  "instructions": ["a.md", "b.md", "c.md"],
  "theme": "dark"
}`;

function instructionsOf(text: string): unknown {
	return parseJsoncObject(text)?.value["instructions"];
}

describe("top-level merge with omitted instructions", () => {
	test("an existing instructions list drops the omitted destination path and keeps the rest", () => {
		const destination = `{
  "instructions": ["local.md"],
  "destinationOnly": true
}`;

		const merged = mergeTopLevel(SOURCE, destination, "project", new Set(), new Set(["b.md"]));

		expect(merged).not.toBeNull();
		const parsed = parseJsoncObject(merged ?? "");
		expect(parsed?.value["instructions"]).toEqual(["a.md", "c.md"]);
		expect(parsed?.value["destinationOnly"]).toBe(true);
		expect(parsed?.value["theme"]).toBe("dark");
	});

	test("a destination without instructions receives the filtered list", () => {
		const merged = mergeTopLevel(SOURCE, "{}", "project", new Set(), new Set(["b.md"]));

		expect(instructionsOf(merged ?? "")).toEqual(["a.md", "c.md"]);
	});

	test("containment compares against the filtered list, not the source list", () => {
		const merged = mergeTopLevel(SOURCE, "{}", "project", new Set(), new Set(["b.md"]));

		expect(isMerged(SOURCE, merged ?? "", "project", new Set(), new Set(["b.md"]))).toBe(true);
		expect(isMerged(SOURCE, merged ?? "", "project")).toBe(false);
	});
});

const MCP_SOURCE = `{
  "mcp": {
    "servers": {
      "shared-tool": { "command": ["npx", "shared-tool"] },
      "source-only": { "command": ["node", "local.mjs"] }
    }
  }
}`;

function mcpServersOf(text: string): Record<string, unknown> | undefined {
	const mcp = parseJsoncObject(text)?.value["mcp"];
	if (mcp === null || typeof mcp !== "object" || Array.isArray(mcp)) return undefined;
	const servers = (mcp as Record<string, unknown>)["servers"];
	if (servers === null || typeof servers !== "object" || Array.isArray(servers)) return undefined;
	return servers as Record<string, unknown>;
}

describe("top-level merge with omitted MCP servers", () => {
	test("a destination without mcp receives source servers minus omitted names", () => {
		const merged = mergeTopLevel(MCP_SOURCE, "{}", "project", new Set(["source-only"]));

		expect(merged).not.toBeNull();
		expect(mcpServersOf(merged ?? "")).toEqual({
			"shared-tool": { command: ["npx", "shared-tool"] },
		});
	});

	test("an existing mcp.servers object omits excluded source servers while preserving destination-only servers", () => {
		const destination = `{
  "mcp": {
    "servers": {
      "shared-tool": { "command": ["npx", "old"] },
      "destination-only": { "command": ["custom"] }
    }
  }
}`;

		const merged = mergeTopLevel(MCP_SOURCE, destination, "project", new Set(["source-only"]));

		expect(merged).not.toBeNull();
		expect(mcpServersOf(merged ?? "")).toEqual({
			"shared-tool": { command: ["npx", "shared-tool"] },
			"destination-only": { command: ["custom"] },
		});
	});

	test("containment ignores omitted MCP servers and rejects missing non-omitted servers", () => {
		const merged = mergeTopLevel(MCP_SOURCE, "{}", "project", new Set(["source-only"]));

		expect(isMerged(MCP_SOURCE, merged ?? "", "project", new Set(["source-only"]))).toBe(true);
		expect(isMerged(MCP_SOURCE, merged ?? "", "project")).toBe(false);
	});
});
