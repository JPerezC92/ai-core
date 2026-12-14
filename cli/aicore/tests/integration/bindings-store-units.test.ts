/**
 * Integration: the recorded units across the real adapter boundary.
 *
 * The destination's inventory is written by the real adapter to a real file and
 * read back through the real reader. One behavioral concern: a narrowed unit
 * selection survives a save and a read, an inventory that states none keeps
 * receiving every selectable unit, and a full selection leaves the file's shape
 * as it always was.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import { YamlBindingsStore } from "#infrastructure/synchronization/bindings-store.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { makeBindingsDocument } from "#support/synchronization.factory.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-bindings-units-";

let root: string;
let rootPrefix: string;
let bindingsPath: string;
const store = new YamlBindingsStore();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
	bindingsPath = join(root, "core.yaml");
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

describe("a recorded unit selection", () => {
	test("a narrowed selection survives a save and a read", async () => {
		await store.save(bindingsPath, makeBindingsDocument({ units: ["development"] }));

		const text = await readFile(bindingsPath, "utf8");
		expect(text).toContain("units: [development]");

		const reloaded = await store.load(bindingsPath);
		expect(reloaded?.units).toEqual(["development"]);
	});

	test("an inventory that states no units receives every selectable unit", async () => {
		await store.save(bindingsPath, makeBindingsDocument());

		const text = await readFile(bindingsPath, "utf8");
		expect(text).not.toContain("units:");

		const reloaded = await store.load(bindingsPath);
		expect(reloaded?.units).toEqual([...SELECTABLE_UNITS]);
	});

	test("a selected unit survives beside the destination's own opt-outs", async () => {
		await store.save(
			bindingsPath,
			makeBindingsDocument({ units: ["incident"], exclude: [".agents/skills/op-model/"] }),
		);

		const reloaded = await store.load(bindingsPath);
		expect(reloaded?.units).toEqual(["incident"]);
		expect(reloaded?.exclude).toEqual([".agents/skills/op-model/"]);
	});
});
