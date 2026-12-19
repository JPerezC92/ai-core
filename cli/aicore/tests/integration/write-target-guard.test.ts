/**
 * Integration: the write-target preflight across its real filesystem boundary.
 *
 * One behavioral concern — `LocalWriteTargetGuard` refuses the write-target
 * shapes the domain rule rejects, and returns no refusal for a fully-inside set.
 * The guard and the filesystem run for real over a disposable root (contract
 * T4, T18); nothing the preflight observes is doubled (T17).
 *
 * Every case is reachable without a file symbolic link, because Windows cannot
 * create a file symbolic link without elevation and a case that can only skip
 * would protect nothing. Directory junctions and hard links exercise the
 * ancestor-link, target-link, and inode-aliasing rules portably.
 */

import { link, lstat, mkdir, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { MODE_RAW } from "#domain/synchronization/constants.ts";
import type { WriteTargetRequest } from "#domain/synchronization/ports.ts";
import { LocalWriteTargetGuard } from "#infrastructure/synchronization/write-target-guard.ts";
import { createTemporaryRoot, disposeTemporaryRoot } from "#support/disposable-root.ts";
import { BOUND_SOURCE, makeBindingsDocument } from "#support/synchronization.factory.ts";

/** Prefix that identifies a root this suite owns. */
const ROOT_PREFIX = "aicore-cli-write-target-guard-";

/** The two roots the guard compares, as siblings under the disposable root. */
const SOURCE_DIRECTORY = "source";
const DESTINATION_DIRECTORY = "destination";

/** The bindings document's path, relative to the destination root. */
const BINDINGS_RELATIVE = ".aicore/core.yaml";

/** A managed payload destination that stays inside the destination root. */
const PAYLOAD_RELATIVE = "docs/guide.md";

/** A destination declaration whose `..` segment lands outside the destination root. */
const ESCAPING_PAYLOAD_RELATIVE = "../outside/payload.md";

let root: string;
let rootPrefix: string;
let sourceRoot: string;
let destinationRoot: string;
const guard = new LocalWriteTargetGuard();

beforeEach(async () => {
	const created = await createTemporaryRoot(ROOT_PREFIX);
	root = created.root;
	rootPrefix = created.prefix;
	sourceRoot = join(root, SOURCE_DIRECTORY);
	destinationRoot = join(root, DESTINATION_DIRECTORY);
	await mkdir(sourceRoot, { recursive: true });
	await mkdir(destinationRoot, { recursive: true });
});

afterEach(async () => {
	await disposeTemporaryRoot(root, rootPrefix);
});

/**
 * One `apply` request for this case, binding the factory's source to `payload`.
 *
 * The roots and topology are this module's fixture; the document comes from the
 * shared factory so the case states only the value it varies (T15).
 */
function makeRequest(
	payload: string = PAYLOAD_RELATIVE,
	overrides: Partial<WriteTargetRequest> = {},
): WriteTargetRequest {
	return {
		command: "apply",
		sourceRoot,
		destinationRoot,
		bindingsPath: join(destinationRoot, BINDINGS_RELATIVE),
		document: makeBindingsDocument({
			bindings: [{ source: BOUND_SOURCE, destinations: [payload], declaredMode: MODE_RAW }],
		}),
		modes: new Map([[BOUND_SOURCE, MODE_RAW]]),
		...overrides,
	};
}

describe("write-target preflight", () => {
	test("a destination declaration that escapes the destination root is refused", async () => {
		const refusal = await guard.refuse(makeRequest(ESCAPING_PAYLOAD_RELATIVE));

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: destination payload write target escapes destination root: ` +
				`${join(destinationRoot, ESCAPING_PAYLOAD_RELATIVE)}`,
		);
	});

	test("a target that resolves inside the source tree is refused", async () => {
		const bindingsPath = join(sourceRoot, BINDINGS_RELATIVE);

		const refusal = await guard.refuse(makeRequest(PAYLOAD_RELATIVE, { bindingsPath }));

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: bindings write target resolves inside source tree: ${bindingsPath}`,
		);
	});

	test("a target that already exists as a directory where a file is expected is refused", async () => {
		await mkdir(join(destinationRoot, PAYLOAD_RELATIVE), { recursive: true });

		const refusal = await guard.refuse(makeRequest());

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: destination payload write target is not a regular file: ` +
				`${join(destinationRoot, PAYLOAD_RELATIVE)}`,
		);
	});

	test("a fully-inside target set earns no refusal", async () => {
		expect(await guard.refuse(makeRequest())).toBeNull();
	});

	test("a target that shares the inode of a source-tree file is refused", async () => {
		const sourceFile = join(sourceRoot, "shared-source.md");
		const payload = join(destinationRoot, PAYLOAD_RELATIVE);
		await writeFile(sourceFile, "# shared\n", "utf8");
		await mkdir(join(destinationRoot, "docs"), { recursive: true });
		// A hard link is an ordinary directory entry, not a symbolic link, so this
		// exercises the inode-aliasing rule rather than the link rule.
		await link(sourceFile, payload);

		const refusal = await guard.refuse(makeRequest());

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: destination payload write target shares a source-tree file inode: ${payload}`,
		);
	});

	test("a planned file-delete or secret write sharing a source-tree file inode is refused", async () => {
		const sourceFile = join(sourceRoot, "shared-source.txt");
		const retired = join(destinationRoot, "retired.txt");
		const ignore = join(destinationRoot, ".gitignore");
		await writeFile(sourceFile, "owned\n", "utf8");
		await link(sourceFile, retired);
		await link(sourceFile, ignore);

		const deleteRefusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				phase: "mutations",
				mutations: [{ path: retired, kind: "file-delete", owner: "payload" }],
			}),
		);
		expect(deleteRefusal?.code).toBe("invalid");
		expect(deleteRefusal?.message).toBe(
			`invalid write target: destination payload write target shares a source-tree file inode: ${retired}`,
		);

		const secretRefusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				phase: "mutations",
				mutations: [{ path: ignore, kind: "file-write", owner: "secret" }],
			}),
		);
		expect(secretRefusal?.code).toBe("invalid");
		expect(secretRefusal?.message).toContain(`shares a source-tree file inode: ${ignore}`);
	});

	test("two declared outputs that share a filesystem inode are refused", async () => {
		const first = join(destinationRoot, "docs/first.md");
		const second = join(destinationRoot, "docs/second.md");
		await mkdir(join(destinationRoot, "docs"), { recursive: true });
		await writeFile(first, "# duplicated\n", "utf8");
		await link(first, second);

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				document: makeBindingsDocument({
					bindings: [
						{
							source: BOUND_SOURCE,
							destinations: ["docs/first.md", "docs/second.md"],
							declaredMode: MODE_RAW,
						},
					],
				}),
			}),
		);

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: distinct write targets share a filesystem inode: ${first} and ${second}`,
		);
	});
});

describe("reads over a directory and the secret setup's writes", () => {
	test("a read path that exists as a directory is refused for a payload owner", async () => {
		const payload = join(destinationRoot, PAYLOAD_RELATIVE);
		await mkdir(payload, { recursive: true });

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, { phase: "read", readPaths: [{ path: payload, owner: "payload" }] }),
		);

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(`invalid write target: read path is not a regular file: ${payload}`);
	});

	test("the secret setup's own read tolerates a directory where the ignore file belongs", async () => {
		const ignore = join(destinationRoot, ".gitignore");
		await mkdir(ignore, { recursive: true });

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, { phase: "read", readPaths: [{ path: ignore, owner: "secret" }] }),
		);

		expect(refusal).toBeNull();
	});

	test("a secret-owned file write over a directory is not refused before the write raises", async () => {
		const ignore = join(destinationRoot, ".gitignore");
		await mkdir(ignore, { recursive: true });

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				phase: "mutations",
				mutations: [{ path: ignore, kind: "file-write", owner: "secret" }],
			}),
		);

		expect(refusal).toBeNull();
	});

	test("a payload-owned file write over a directory is still refused", async () => {
		const payload = join(destinationRoot, PAYLOAD_RELATIVE);
		await mkdir(payload, { recursive: true });

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				phase: "mutations",
				mutations: [{ path: payload, kind: "file-write", owner: "payload" }],
			}),
		);

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: destination payload write target is not a regular file: ${payload}`,
		);
	});

	test("a directory creation whose target already exists as a file is still refused", async () => {
		const secrets = join(destinationRoot, ".secrets");
		await writeFile(secrets, "not a directory\n");

		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, {
				phase: "mutations",
				mutations: [{ path: secrets, kind: "directory-create", owner: "directory" }],
			}),
		);

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(`invalid write target: directory write target is not a directory: ${secrets}`);
	});
});

describe("a managed path reached through a symlinked ancestor", () => {
	/** The directory inside the destination root a junction may point at. */
	const INSIDE_RELATIVE = "real";
	/** The junction's own name inside the destination root. */
	const LINK_RELATIVE = "linked";
	/** The managed destination reached through that junction. */
	const LINKED_PAYLOAD_RELATIVE = `${LINK_RELATIVE}/payload.md`;

	/**
	 * Create a directory junction.
	 *
	 * A junction is the platform's directory link: it needs no elevated
	 * privilege on Windows, and on POSIX it is the same non-regular entry the
	 * distribution rule skips.
	 */
	async function createJunction(target: string, path: string): Promise<void> {
		await symlink(target, path, "junction");
	}

	/**
	 * The three shapes the commands run: the phase-less shape `check` runs,
	 * and the read and mutation phases `apply` and `init` run.
	 */
	function shapesFor(payload: string): readonly WriteTargetRequest[] {
		const path = join(destinationRoot, payload);
		return [
			makeRequest(payload),
			makeRequest(payload, { phase: "read", readPaths: [{ path, owner: "payload" }] }),
			makeRequest(payload, {
				phase: "mutations",
				mutations: [{ path, kind: "file-write", owner: "payload" }],
			}),
		];
	}

	test("a managed path whose ancestor link resolves inside the destination root is accepted", async () => {
		await mkdir(join(destinationRoot, INSIDE_RELATIVE), { recursive: true });
		await createJunction(join(destinationRoot, INSIDE_RELATIVE), join(destinationRoot, LINK_RELATIVE));

		for (const shape of shapesFor(LINKED_PAYLOAD_RELATIVE)) {
			expect(await guard.refuse(shape), shape.phase ?? "check").toBeNull();
		}
	});

	test("a managed target that is itself a symbolic link is refused", async () => {
		const linkedTarget = "linked-target";
		await mkdir(join(destinationRoot, INSIDE_RELATIVE), { recursive: true });
		await createJunction(join(destinationRoot, INSIDE_RELATIVE), join(destinationRoot, linkedTarget));
		expect((await lstat(join(destinationRoot, linkedTarget))).isSymbolicLink()).toBe(true);

		for (const shape of shapesFor(linkedTarget)) {
			const refusal = await guard.refuse(shape);
			expect(refusal?.code, shape.phase ?? "check").toBe("invalid");
			expect(refusal?.message, shape.phase ?? "check").toBe(
				`invalid write target: destination payload write target is a symbolic link: ` +
					`${join(destinationRoot, linkedTarget)}`,
			);
		}
	});

	test("a managed path whose ancestor link resolves outside the destination root is refused", async () => {
		const outside = join(root, "outside");
		await mkdir(outside, { recursive: true });
		await createJunction(outside, join(destinationRoot, LINK_RELATIVE));

		const path = join(destinationRoot, LINKED_PAYLOAD_RELATIVE);
		const readRefusal = await guard.refuse(
			makeRequest(LINKED_PAYLOAD_RELATIVE, {
				phase: "read",
				readPaths: [{ path, owner: "payload" }],
			}),
		);
		expect(readRefusal?.code).toBe("invalid");
		expect(readRefusal?.message).toBe(`invalid write target: read path escapes destination root: ${path}`);

		for (const shape of shapesFor(LINKED_PAYLOAD_RELATIVE).filter((request) => request.phase !== "read")) {
			const refusal = await guard.refuse(shape);
			expect(refusal?.code, shape.phase ?? "check").toBe("invalid");
			expect(refusal?.message, shape.phase ?? "check").toBe(
				`invalid write target: destination payload write target escapes destination root: ${path}`,
			);
		}
	});

	test("a managed path whose ancestor link resolves into the source tree is refused", async () => {
		await createJunction(sourceRoot, join(destinationRoot, LINK_RELATIVE));

		for (const shape of shapesFor(LINKED_PAYLOAD_RELATIVE)) {
			const refusal = await guard.refuse(shape);
			expect(refusal?.code, shape.phase ?? "check").toBe("invalid");
		}
	});
});

describe("root and alias refusals", () => {
	test("overlapping source and destination roots are refused", async () => {
		const refusal = await guard.refuse(
			makeRequest(PAYLOAD_RELATIVE, { destinationRoot: join(sourceRoot, DESTINATION_DIRECTORY) }),
		);

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe("invalid write target: source and destination roots overlap");
	});

	test("a second output path that resolves to the same target is refused", async () => {
		const aliased = join(destinationRoot, PAYLOAD_RELATIVE);

		const refusal = await guard.refuse(makeRequest(PAYLOAD_RELATIVE, { bindingsPath: aliased }));

		expect(refusal?.code).toBe("invalid");
		expect(refusal?.message).toBe(
			`invalid write target: distinct write targets alias after resolution: ${aliased} and ${aliased}`,
		);
	});
});
