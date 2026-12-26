/**
 * Integration: the clearance registry across its real boundary.
 *
 * One behavioral concern — what a registry file on disk declares reaches the
 * port as written, and a file that cannot be read or is not the document's shape
 * is reported with its reason (contract T4, T18).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { CLEARANCE_FILENAME } from "#domain/synchronization/constants.ts";
import { JsonClearanceStore } from "#infrastructure/synchronization/clearance-store.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeClearanceText } from "#support/synchronization.factory.ts";

const ROOT_PREFIX = "aicore-cli-clearance-store-";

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

describe("a readable registry", () => {
	// Source: the clearance document schema.
	test("maps each record's values as written", async () => {
		await writeRegistry({
			"notes.md": {
				mode: "merge",
				unit: "baseline",
				omit_mcp_servers: ["local-only"],
				editors: { cursor: { destination: "rules/notes.mdc", format: "cursor-rule" } },
			},
		});

		expect(await store.load(root)).toEqual({
			exists: true,
			reason: null,
			declarations: [
				{
					path: "notes.md",
					malformed: null,
					mode: "merge",
					unit: "baseline",
					omitMcpServers: ["local-only"],
					editors: [
						{
							editor: "cursor",
							malformed: null,
							destination: "rules/notes.mdc",
							omitted: undefined,
							format: "cursor-rule",
						},
					],
				},
			],
		});
	});
});

describe("an unreadable registry", () => {
	// Source: the audit finding that a read error was reported as an invalid file with no cause.
	test("reports the read failure as the reason", async () => {
		// A directory in the file's place fails the read for every user, root included.
		await mkdir(join(root, CLEARANCE_FILENAME));

		const loaded = await store.load(root);

		expect(loaded).toMatchObject({ declarations: null, exists: true });
		expect(loaded.reason).toMatch(/^cannot read clearance file: EISDIR/u);
	});
});
