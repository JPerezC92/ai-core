/**
 * Integration: the filesystem probe adapter across its real boundary.
 *
 * Path resolution and existence questions, over synthetic temporary paths only
 * (contract T4, T18).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { LocalFilesystemProbe } from "#infrastructure/filesystem-probe.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-probe-";

let root: string;
let rootPrefix: string;
const probe = new LocalFilesystemProbe();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

describe("path resolution", () => {
	// Source: the checkout containment rule compares resolved paths.
	test("a traversal segment is collapsed", () => {
		expect(probe.resolve(`${root}/core/../outside`)).toBe(join(root, "outside"));
	});
});

describe("existence probes distinguish absence from presence", () => {
	test("an absent path is neither a directory nor a file", async () => {
		const absent = join(root, "absent");
		expect(await probe.isDirectory(absent)).toBe(false);
		expect(await probe.isFile(absent)).toBe(false);
	});

	test("a real directory and a real file are reported correctly", async () => {
		const directory = join(root, "present");
		await mkdir(directory);
		const file = join(root, "present.txt");
		await writeFile(file, "content", "utf8");

		expect(await probe.isDirectory(directory)).toBe(true);
		expect(await probe.isFile(directory)).toBe(false);
		expect(await probe.isFile(file)).toBe(true);
		expect(await probe.isDirectory(file)).toBe(false);
	});
});
