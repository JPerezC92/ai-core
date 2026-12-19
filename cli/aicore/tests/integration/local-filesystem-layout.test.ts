/**
 * Integration: the layout adapter across its real filesystem boundary.
 *
 * One behavioral concern — `LocalFilesystemLayout.enumerateFilesUnder` returns
 * only regular distributable files under a directory root, skipping dependency
 * directories, version-control directories, bytecode caches, and links —
 * exercised against a real isolated disposable root (contract T4, T18).
 */

import { mkdir, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { LocalFilesystemLayout } from "#infrastructure/synchronization/local-filesystem-layout.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-layout-";

/** Prefix for the throwaway roots the capability probes create. */
const PROBE_PREFIX = "aicore-cli-layout-probe-";

/**
 * Create a link at `path` that points at the directory `target`.
 *
 * Windows refuses a directory symbolic link without an elevated privilege but
 * creates a junction without elevation, and a junction is the same non-regular
 * entry the distribution rule must skip; POSIX creates a directory symbolic
 * link. Both are created here so a case expresses the platform-independent rule.
 */
async function createDirectoryLink(target: string, path: string): Promise<void> {
	await symlink(resolve(dirname(path), target), path, process.platform === "win32" ? "junction" : "dir");
}

/** Return `true` when this platform lets the suite create a directory link. */
async function canCreateDirectoryLinks(): Promise<boolean> {
	const created = await createTemporaryRoot(PROBE_PREFIX);
	try {
		await mkdir(join(created.root, "target"), { recursive: true });
		await createDirectoryLink("target", join(created.root, "link"));
		return true;
	} catch {
		return false;
	} finally {
		await disposeTemporaryRoot(created.root, created.prefix);
	}
}

/**
 * Return `true` when this platform lets the suite create a symbolic link.
 *
 * Windows refuses symbolic links without an elevated privilege, so the
 * file-link case is reported as skipped there rather than as covered.
 */
async function canCreateSymlinks(): Promise<boolean> {
	const created = await createTemporaryRoot(PROBE_PREFIX);
	try {
		await symlink("target", join(created.root, "link"));
		return true;
	} catch {
		return false;
	} finally {
		await disposeTemporaryRoot(created.root, created.prefix);
	}
}

let root: string;
let rootPrefix: string;
const layout = new LocalFilesystemLayout();
const directoryLinksAvailable = await canCreateDirectoryLinks();
const symlinksAvailable = await canCreateSymlinks();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

async function writeFixture(relativePath: string, content: string): Promise<void> {
	const absolute = join(root, relativePath);
	await mkdir(dirname(absolute), { recursive: true });
	await writeFile(absolute, content, "utf8");
}

describe("directory enumeration", () => {
	test("dependency installation directories, the version-control directory and interpreter caches never join", async () => {
		await writeFixture("SKILL.md", "skill body\n");
		await writeFixture("scripts/run.ts", "export const run = () => 0;\n");
		await writeFixture("node_modules/.bin/demo", "#!/bin/sh\n");
		await writeFixture("node_modules/demo/index.js", "module.exports = {};\n");
		await writeFixture(".git/config", "[core]\n");
		await writeFixture("__pycache__/module.cpython-312.pyc", "cache bytes\n");
		await writeFixture("scripts/legacy.pyc", "cache bytes\n");

		expect(await layout.enumerateFilesUnder(root)).toEqual(["SKILL.md", "scripts/run.ts"]);
	});

	test.skipIf(!directoryLinksAvailable)("a directory link is neither followed nor reported", async () => {
		await writeFixture("SKILL.md", "skill body\n");
		await writeFixture("references/guide.md", "reference body\n");
		await createDirectoryLink("references", join(root, "linked"));

		expect(await layout.enumerateFilesUnder(root)).toEqual(["SKILL.md", "references/guide.md"]);
	});

	test.skipIf(!symlinksAvailable)("a file-level link is neither followed nor reported", async () => {
		await writeFixture("SKILL.md", "skill body\n");
		await writeFixture("references/guide.md", "reference body\n");
		await symlink("references/guide.md", join(root, "guide-link.md"));

		expect(await layout.enumerateFilesUnder(root)).toEqual(["SKILL.md", "references/guide.md"]);
	});
});
