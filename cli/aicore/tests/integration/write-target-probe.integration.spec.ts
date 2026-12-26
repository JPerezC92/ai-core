/**
 * Integration: the write-target probe across its real filesystem boundary.
 *
 * One behavioral concern — the facts `LocalWriteTargetProbe` reports about real
 * entries. Which facts are refused is the preflight operation's unit concern.
 * Directory junctions and hard links exercise link and aliasing facts without
 * the elevation a file symbolic link needs on Windows (contract T4, T18).
 */

import { link, mkdir, realpath, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import type { WriteTargetCandidate } from "#domain/synchronization/ports.ts";
import { LocalWriteTargetProbe } from "#infrastructure/synchronization/write-target-probe.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-write-target-probe-";

let root: string;
let rootPrefix: string;
let sourceRoot: string;
let destinationRoot: string;

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	rootPrefix = created.prefix;
	// The platform's own temporary directory may sit behind a link.
	root = created.root;
	sourceRoot = join(await realpath(root), "source");
	destinationRoot = join(await realpath(root), "destination");
	await mkdir(sourceRoot);
	await mkdir(destinationRoot);
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

async function observe(paths: readonly string[], sourceIdentities = true) {
	const targets: WriteTargetCandidate[] = paths.map((path) => ({ kind: "destination payload", path }));
	const observed = await new LocalWriteTargetProbe().observe({
		sourceRoot,
		destinationRoot,
		targets,
		sourceIdentities,
	});
	if (!observed.ok) {
		throw new Error(observed.reason);
	}
	return observed.facts;
}

// Source: requirement R11 of the core-synchronization feature.
describe("observed facts", () => {
	test("an absent path, a file and a directory are told apart", async () => {
		const absent = join(destinationRoot, "docs/absent.md");
		const file = join(destinationRoot, "file.md");
		await writeFile(file, "content");

		const { targets } = await observe([absent, file, destinationRoot]);

		expect(targets[0]).toMatchObject({ exists: false, resolvedPath: absent, identity: null });
		expect(targets[1]).toMatchObject({ exists: true, regularFile: true, directory: false, symbolicLink: false });
		expect(targets[2]).toMatchObject({ exists: true, regularFile: false, directory: true });
	});

	test("hard links report the identity of the source file they share", async () => {
		const sourceFile = join(sourceRoot, "nested/shared.md");
		const linked = join(destinationRoot, "linked.md");
		await mkdir(join(sourceRoot, "nested"));
		await writeFile(sourceFile, "content");
		await link(sourceFile, linked);

		const facts = await observe([linked]);

		expect(facts.targets[0]?.identity).not.toBeNull();
		expect(facts.sourceFileIdentities).toEqual([facts.targets[0]?.identity]);
		expect((await observe([linked], false)).sourceFileIdentities).toEqual([]);
	});

	test("a junction is reported as a link, and a path through it resolves to where it lands", async () => {
		const junction = join(destinationRoot, "linked");
		await symlink(sourceRoot, junction, "junction");

		const { targets } = await observe([junction, join(junction, "payload.md")]);

		expect(targets[0]?.symbolicLink).toBe(true);
		expect(targets[1]).toMatchObject({ symbolicLink: false, resolvedPath: join(sourceRoot, "payload.md") });
	});

	test("a path the filesystem refuses to resolve is answered with its reason", async () => {
		const first = join(destinationRoot, "first");
		const second = join(destinationRoot, "second");
		await symlink(second, first, "junction");
		await symlink(first, second, "junction");

		const observed = await new LocalWriteTargetProbe().observe({
			sourceRoot,
			destinationRoot,
			targets: [{ kind: "destination payload", path: join(first, "payload.md") }],
			sourceIdentities: false,
		});

		expect(observed).toMatchObject({ ok: false, reason: expect.stringContaining("ELOOP") });
	});
});
