/**
 * Integration: clearance record unit and `omit_mcp_servers` mapping across the
 * real `JsonClearanceStore` filesystem boundary.
 *
 * One behavioral concern — the registry store validates each cleared record's
 * required distribution unit and optional merge-only `omit_mcp_servers` list
 * when reading from a real temporary file (contract T4, T18).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { CLEARANCE_FILENAME } from "#domain/synchronization/constants.ts";
import { JsonClearanceStore } from "#infrastructure/synchronization/clearance-store.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeClearanceText } from "#support/synchronization.factory.ts";

const ROOT_PREFIX = "aicore-cli-clearance-units-";

let root: string;
let rootPrefix: string;
const store = new JsonClearanceStore();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

async function writeRegistry(cleared: Readonly<Record<string, Readonly<Record<string, unknown>>>>): Promise<void> {
	await writeFile(join(root, CLEARANCE_FILENAME), makeClearanceText(cleared), "utf8");
}

describe("a cleared record declares its unit", () => {
	test("a file record without a unit is refused as malformed input", async () => {
		await writeRegistry({ "notes.md": { mode: "raw" } });

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/cleared record for notes\.md declares no unit/);
		expect(loaded.reason).toMatch(/requires unit in baseline, development, incident/);
	});

	test("a file record naming an unknown unit is refused with the value it read", async () => {
		await writeRegistry({ "notes.md": { mode: "raw", unit: "operations" } });

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/declares an unknown unit: "operations"/);
	});

	test("a directory root must declare its unit too", async () => {
		await writeRegistry({ "skills/": { mode: "raw" } });

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/cleared record for skills\/ declares no unit/);
	});
});

describe("omit_mcp_servers in cleared records", () => {
	test("a merge record parses omit_mcp_servers and defaults it to empty when absent", async () => {
		await writeRegistry({
			".opencode/opencode.jsonc": {
				mode: "merge",
				unit: "baseline",
				omit_mcp_servers: ["local-only"],
			},
			"other.jsonc": {
				mode: "merge",
				unit: "baseline",
			},
		});

		const loaded = await store.load(root);

		expect(loaded.reason).toBeNull();
		expect(loaded.entries?.get(".opencode/opencode.jsonc")).toMatchObject({
			mode: "merge",
			omitMcpServers: ["local-only"],
		});
		expect(loaded.entries?.get("other.jsonc")).toMatchObject({
			mode: "merge",
			omitMcpServers: [],
		});
	});

	test("a raw record naming omit_mcp_servers is refused", async () => {
		await writeRegistry({
			"notes.md": { mode: "raw", unit: "baseline", omit_mcp_servers: ["local-only"] },
		});

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/may name omit_mcp_servers only in merge mode/);
	});

	test("a merge record with a non-array or empty-string omit_mcp_servers value is refused", async () => {
		await writeRegistry({
			".opencode/opencode.jsonc": { mode: "merge", unit: "baseline", omit_mcp_servers: "local-only" },
		});
		const nonArray = await store.load(root);
		expect(nonArray.entries).toBeNull();
		expect(nonArray.reason).toMatch(/has an invalid omit_mcp_servers list/);

		await writeRegistry({
			".opencode/opencode.jsonc": { mode: "merge", unit: "baseline", omit_mcp_servers: ["local-only", ""] },
		});
		const emptyEntry = await store.load(root);
		expect(emptyEntry.entries).toBeNull();
		expect(emptyEntry.reason).toMatch(/has an invalid omit_mcp_servers list/);
	});
});

describe("an unreadable registry", () => {
	// Source: the audit finding that a read error was reported as an invalid file with no cause.
	test("reports the read failure as the reason", async () => {
		// A directory in the file's place fails the read for every user, root included.
		await mkdir(join(root, CLEARANCE_FILENAME));

		const loaded = await store.load(root);

		expect(loaded).toMatchObject({ entries: null, exists: true });
		expect(loaded.reason).toMatch(/^cannot read clearance file: EISDIR/u);
	});
});
