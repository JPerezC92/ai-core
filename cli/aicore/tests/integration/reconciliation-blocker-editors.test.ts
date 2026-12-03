/**
 * Integration: the reconciliation blocker across the enrolled editors.
 *
 * One behavioral concern — the block a real destination root receives keeps
 * every shared paragraph for every enrolled editor, and leaves out only the
 * project-configuration section, which describes a file an editor's own
 * delivery does not reach.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { RECONCILE_BEGIN, RECONCILE_END } from "#domain/synchronization/constants.ts";
import type { EditorProfile } from "#domain/synchronization/editor-profile.ts";
import { LocalFilesystemLayout } from "#infrastructure/synchronization/local-filesystem-layout.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeBindingsDocument } from "#support/synchronization.factory.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-reconciliation-blocker-";

/** The root runtime file the blocker is written into. */
const ROOT_FILE = "AGENTS.md";

/** Text that must survive the blocker write outside the block. */
const ROOT_TEXT = "# Destination\n";

/** The section only an editor whose delivery includes the config file receives. */
const CONFIG_SECTION = /opencode\.jsonc|Destination-owned MCP servers/u;

/** Paragraph openings the block shares with every enrolled editor. */
const SHARED_ANCHORS = [
	"**Permanent rule — adopt it now",
	"**What happened.**",
	"**Do this for every file listed",
	"**To finish.**",
];

let root: string;
let rootPrefix: string;
const layout = new LocalFilesystemLayout();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

/** Write the blocker for one editor into its own destination and read it back. */
async function syncInto(editor: EditorProfile): Promise<string> {
	const destination = join(root, editor);
	await mkdir(destination);
	const rootFile = join(destination, ROOT_FILE);
	await writeFile(rootFile, ROOT_TEXT, "utf8");

	await layout.syncBlocker(destination, makeBindingsDocument({ editor }), ["AGENTS.md"], []);

	return readFile(rootFile, "utf8");
}

/** The block's own lines, markers excluded, unwrapped from the quote prefix. */
function blockLines(text: string): readonly string[] {
	const lines = text.split("\n");
	const begin = lines.findIndex((line) => line === RECONCILE_BEGIN);
	const end = lines.findIndex((line) => line === RECONCILE_END);
	expect(begin).toBeGreaterThanOrEqual(0);
	expect(end).toBeGreaterThan(begin);
	return lines
		.slice(begin + 1, end)
		.map((line) => line.replace(/^> ?/u, "").trim())
		.filter((line) => line !== "");
}

describe("the blocker's unresolved-source section", () => {
	test("a resolved reason names both paths and the configuration to investigate", async () => {
		const destination = join(root, "cursor");
		await mkdir(destination);
		const rootFile = join(destination, ROOT_FILE);
		await writeFile(rootFile, ROOT_TEXT, "utf8");

		await layout.syncBlocker(
			destination,
			makeBindingsDocument({ editor: "cursor" }),
			["AGENTS.md"],
			[{ source: "shared/SKILL.md", destination: "AGENTS.md", reason: "unestablished" }],
		);

		const text = await readFile(rootFile, "utf8");
		expect(text).toContain("RECONCILIATION REQUIRED — UNRESOLVED MANAGED SOURCE");
		expect(text).toContain("`shared/SKILL.md`");
		expect(text).toContain("`AGENTS.md`");
		expect(text).toContain("ownership cannot be established");
		expect(text).toContain("STOP that reconciliation attempt and ask the user");
		expect(text.startsWith(ROOT_TEXT)).toBe(true);
	});
});

describe("the blocker's retired-metadata section", () => {
	test("it names the narrow cleanup and protects the core region", async () => {
		const destination = join(root, "opencode");
		await mkdir(destination);
		const rootFile = join(destination, ROOT_FILE);
		await writeFile(rootFile, ROOT_TEXT, "utf8");

		await layout.syncBlocker(
			destination,
			makeBindingsDocument({ editor: "opencode" }),
			[ROOT_FILE, ".opencode/agents/reviewer.md"],
			[],
			[
				{ destination: ROOT_FILE, preCoreBody: true, title: null, retiredKeys: [] },
				{
					destination: ".opencode/agents/reviewer.md",
					preCoreBody: false,
					title: null,
					retiredKeys: ["version", "local-version"],
				},
			],
		);

		const text = await readFile(rootFile, "utf8");
		expect(text).toContain("RETIRED METADATA");
		expect(text).toContain("move what belongs to this project");
		expect(text).toContain("`version`, `local-version`");
		expect(text).toContain("Delete only those keys");
		expect(text).toContain(
			"Never edit, move or delete anything between `<!-- core:begin -->` and `<!-- core:end -->`",
		);
		expect(text.startsWith(ROOT_TEXT)).toBe(true);
	});

	test("a destination with no retired structure receives no such section", async () => {
		const text = await syncInto("opencode");

		expect(text).not.toContain("RETIRED METADATA");
	});

	test("each root title finding names the one local edit the owner makes", async () => {
		const destination = join(root, "title");
		await mkdir(destination);
		const rootFile = join(destination, ROOT_FILE);
		await writeFile(rootFile, ROOT_TEXT, "utf8");

		await layout.syncBlocker(
			destination,
			makeBindingsDocument({ editor: "opencode" }),
			[ROOT_FILE],
			[],
			[
				{ destination: ROOT_FILE, preCoreBody: false, title: "missing", retiredKeys: [] },
				{ destination: "other/AGENTS.md", preCoreBody: false, title: "misplaced", retiredKeys: [] },
				{ destination: "third/AGENTS.md", preCoreBody: false, title: "duplicate", retiredKeys: [] },
			],
		);

		const text = await readFile(rootFile, "utf8");
		expect(text).toContain("no document title above `<!-- core:begin -->`");
		expect(text).toContain("the document title is inside the project region");
		expect(text).toContain("a second document title appears inside the project region");
		expect(text).toContain("the single title line above it");
		expect(text.startsWith(ROOT_TEXT)).toBe(true);
	});
});

describe("the blocker's project-configuration section", () => {
	test("Cursor omits it and keeps every shared paragraph", async () => {
		const opencode = await syncInto("opencode");
		const cursor = await syncInto("cursor");

		const opencodeLines = blockLines(opencode);
		const cursorLines = blockLines(cursor);
		const configLines = opencodeLines.filter((line) => CONFIG_SECTION.test(line));

		// The OpenCode body is the reference: it holds the section, and it holds the
		// shared paragraphs the equality below would otherwise not prove present.
		expect(configLines.length).toBeGreaterThan(0);
		for (const anchor of SHARED_ANCHORS) {
			expect(opencodeLines.some((line) => line.includes(anchor))).toBe(true);
		}

		// The section is the only difference: a reintroduced section for Cursor, or a
		// dropped shared paragraph, both break this equality.
		expect(cursorLines).toEqual(opencodeLines.filter((line) => !configLines.includes(line)));
		expect(cursor).not.toMatch(CONFIG_SECTION);

		// The write is confined to the block, for both editors.
		expect(opencode.startsWith(`${ROOT_TEXT}\n${RECONCILE_BEGIN}`)).toBe(true);
		expect(cursor.startsWith(`${ROOT_TEXT}\n${RECONCILE_BEGIN}`)).toBe(true);
		expect(cursor.endsWith(`${RECONCILE_END}\n`)).toBe(true);
	});
});
