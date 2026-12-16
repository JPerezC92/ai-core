/**
 * End to end: the System One MCP server is removed from the checkout without
 * exposing its source-only registration to destinations.
 *
 * Intent: the request to eliminate the System One MCP server leaves no server
 * package under `mcp-servers/`, and a destination enrolled from this checkout
 * receives no `system-one` MCP registration.
 */

import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

import { afterEach, describe, expect, test } from "vitest";

import { type JsoncMapping, type JsoncValue, parseJsoncObject } from "#domain/synchronization/jsonc.ts";
import { CHECKOUT, createFixture, invoke, type Fixture } from "#support/aicore-cli.e2e-harness.ts";

const BINDINGS = ".aicore/core.yaml";
const OPENCODE_CONFIG = ".opencode/opencode.jsonc";

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

/** Whether a parsed JSONC value is a mapping. */
function isMapping(value: JsoncValue | undefined): value is JsoncMapping {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The MCP server names registered by an OpenCode configuration. */
function serverNames(configuration: string): readonly string[] {
	const parsed = parseJsoncObject(configuration);
	expect(parsed, "destination OpenCode configuration must parse").not.toBeNull();
	const mcp = parsed?.value["mcp"];
	const servers = isMapping(mcp) ? mcp["servers"] : undefined;
	if (!isMapping(servers)) {
		return [];
	}
	return Object.keys(servers);
}

describe("System One removal", () => {
	test("the System One MCP server package is absent from the checkout", async () => {
		await expect(stat(join(CHECKOUT, "mcp-servers", "system-one"))).rejects.toThrow();
	});

	test("a destination receives no system-one MCP registration", async () => {
		fixture = await createFixture();
		const created = fixture;

		const applied = await invoke(
			[
				"init",
				"--source",
				CHECKOUT,
				"--destination",
				created.destination,
				"--bindings",
				join(created.destination, BINDINGS),
				"--editor",
				"opencode",
			],
			created,
		);
		expect(applied.status, applied.stderr).toBe(0);

		const delivered = await readFile(join(created.destination, OPENCODE_CONFIG), "utf8");
		const servers = serverNames(delivered);
		expect(servers).toContain("chrome-devtools");
		expect(servers).not.toContain("system-one");
	});
});
