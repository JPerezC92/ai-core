/**
 * Integration: the clearance registry across its real boundary.
 *
 * One behavioral concern — a registry read from a real temporary file names a
 * destination or an omission for every enrolled editor, and an entry that names
 * only some of them is rejected rather than silently reused. The rejection's
 * diagnostic renders an invalid `role` value verbatim — a primitive as its text,
 * a mapping or list as JSON — so the operator reads the value that was rejected
 * (contract T4).
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { readClearanceModes } from "#application/synchronization/clearance-modes.ts";

import { CLEARANCE_FILENAME } from "#domain/synchronization/constants.ts";
import { JsonClearanceStore } from "#infrastructure/synchronization/clearance-store.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeClearanceText } from "#support/synchronization.factory.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-clearance-editors-";

const CLEARED_PATH = ".opencode/opencode.jsonc";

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

/** Write one registry into this case's temporary source root. */
async function writeRegistry(cleared: Readonly<Record<string, Readonly<Record<string, unknown>>>>): Promise<void> {
	await writeFile(join(root, CLEARANCE_FILENAME), makeClearanceText(cleared), "utf8");
}

describe("per-editor destinations", () => {
	test("an entry that names one editor and omits another is rejected", async () => {
		await writeRegistry({
			[CLEARED_PATH]: {
				mode: "merge",
				unit: "development",
				editors: { opencode: { destination: CLEARED_PATH } },
			},
		});

		const loaded = await store.load(root);

		expect(loaded.exists).toBe(true);
		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/does not name every editor: cursor/);
	});

	test("an entry that names every enrolled editor is accepted", async () => {
		await writeRegistry({
			[CLEARED_PATH]: {
				mode: "merge",
				unit: "development",
				editors: {
					opencode: { destination: CLEARED_PATH },
					cursor: { omitted: true },
				},
			},
		});

		const loaded = await store.load(root);

		expect(loaded.reason).toBeNull();
		const entry = loaded.entries?.get(CLEARED_PATH);
		expect(entry?.editors?.get("opencode")).toEqual({
			kind: "delivered",
			destination: CLEARED_PATH,
		});
		expect(entry?.editors?.get("cursor")).toEqual({ kind: "omitted" });
	});
});

describe("a delivery format", () => {
	test("an unknown format is refused rather than ignored", async () => {
		await writeRegistry({
			[".aicore/core/knowledge/agent-contract.md"]: {
				mode: "raw",
				unit: "development",
				editors: {
					opencode: { destination: ".aicore/core/knowledge/agent-contract.md" },
					cursor: { destination: ".cursor/rules/agent-contract.mdc", format: "mdc" },
				},
			},
		});

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/unknown cursor delivery format: mdc/);
	});

	test("a cursor rule names its destination and the framing it receives", async () => {
		await writeRegistry({
			[".aicore/core/knowledge/agent-contract.md"]: {
				mode: "raw",
				unit: "development",
				editors: {
					opencode: { destination: ".aicore/core/knowledge/agent-contract.md" },
					cursor: { destination: ".cursor/rules/agent-contract.mdc", format: "cursor-rule" },
				},
			},
		});

		const loaded = await store.load(root);

		expect(loaded.reason).toBeNull();
		expect(loaded.entries?.get(".aicore/core/knowledge/agent-contract.md")?.editors?.get("cursor")).toEqual({
			kind: "delivered",
			destination: ".cursor/rules/agent-contract.mdc",
			format: "cursor-rule",
		});
	});

	test("a directory root cannot carry a rule format", async () => {
		await writeRegistry({
			"docs/": {
				mode: "raw",
				unit: "development",
				editors: {
					opencode: { destination: "docs/" },
					cursor: { destination: "docs-cursor/", format: "cursor-rule" },
				},
			},
		});

		const loaded = await store.load(root);

		expect(loaded.entries).toBeNull();
		expect(loaded.reason).toMatch(/directory root that cannot carry a cursor rule format/);
	});

	test("a cursor rule reaches the expansion of that editor only", async () => {
		await writeRegistry({
			[".aicore/core/knowledge/agent-contract.md"]: {
				mode: "raw",
				unit: "development",
				editors: {
					opencode: { destination: ".aicore/core/knowledge/agent-contract.md" },
					cursor: { destination: ".cursor/rules/agent-contract.mdc", format: "cursor-rule" },
				},
			},
		});

		const inspection = {
			join: (base: string, relative: string) => join(base, relative),
			isFile: async () => true,
			enumerateFilesUnder: async () => [],
		};

		const cursor = await readClearanceModes(store, inspection, root, "cursor");
		const opencode = await readClearanceModes(store, inspection, root, "opencode");

		expect(cursor.destinations.get(".aicore/core/knowledge/agent-contract.md")).toBe(
			".cursor/rules/agent-contract.mdc",
		);
		expect(cursor.formats.get(".aicore/core/knowledge/agent-contract.md")).toBe("cursor-rule");
		expect(opencode.formats.size).toBe(0);
	});
});

/** The diagnostic a registry whose only defect is the role value reports. */
async function reasonForRole(role: unknown): Promise<string> {
	await writeRegistry({ "docs/a.md": { mode: "region", role } });
	const loaded = await store.load(root);
	expect(loaded.entries, `role ${JSON.stringify(role)} was accepted`).toBeNull();
	return loaded.reason ?? "";
}

describe("a retired role field", () => {
	test("is refused as an unknown field rather than interpreted", async () => {
		expect(await reasonForRole("owner")).toBe("cleared record for docs/a.md has an unknown field: role");
	});
});
