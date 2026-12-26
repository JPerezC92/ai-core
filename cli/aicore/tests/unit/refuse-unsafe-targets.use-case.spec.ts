/**
 * Unit: refusing a run whose reads or writes are unsafe.
 *
 * One behavioral concern — which observed targets the preflight refuses. The
 * probe is doubled, so each case states the facts the filesystem would report.
 *
 * Source: requirement R11 of the core-synchronization feature.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { RefuseUnsafeTargets, type WriteTargetRequest } from "#application/synchronization/refuse-unsafe-targets.ts";
import type { PlannedMutation, PlannedRead } from "#domain/synchronization/ports.ts";
import {
	BOUND_SOURCE,
	makeWriteTargetProbe,
	SOURCE_ROOT,
	SYNCHRONIZATION_BINDINGS_PATH as BINDINGS_PATH,
	SYNCHRONIZATION_DESTINATION_ROOT as DESTINATION_ROOT,
} from "#support/synchronization.factory.ts";

const PAYLOAD = `${DESTINATION_ROOT}/${BOUND_SOURCE}`;
const IGNORE = `${DESTINATION_ROOT}/.gitignore`;
const SECRETS = `${DESTINATION_ROOT}/.secrets`;
const OUTSIDE = "G:/projects/outside/payload.md";
const IDENTITY = { device: 1n, inode: 7n };
const DIRECTORY = { exists: true, directory: true };
const FILE = { exists: true, regularFile: true };

const ROOTS = { sourceRoot: SOURCE_ROOT, destinationRoot: DESTINATION_ROOT };

function read(path: string, owner: PlannedRead["owner"] = "payload"): WriteTargetRequest {
	return { ...ROOTS, phase: "read", readPaths: [{ path, owner }] };
}

function mutate(...mutations: PlannedMutation[]): WriteTargetRequest {
	return { ...ROOTS, phase: "mutations", mutations };
}

function write(path: string, owner: PlannedMutation["owner"] = "payload"): PlannedMutation {
	return { path, kind: "file-write", owner };
}

function refuse(request: WriteTargetRequest, probe = makeWriteTargetProbe()) {
	return new RefuseUnsafeTargets({ probe }).execute(request);
}

/** The read and mutation preflights of one payload path. */
const PHASES = [read(PAYLOAD), mutate(write(PAYLOAD))];

describe("refusing unsafe targets", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("targets inside the destination root earn no refusal", async () => {
		for (const request of [...PHASES, read(BINDINGS_PATH, "bindings"), mutate(write(BINDINGS_PATH, "bindings"))]) {
			expect(await refuse(request)).toBeNull();
		}
	});

	test("a path the filesystem will not resolve is refused with its reason", async () => {
		const probe = makeWriteTargetProbe();
		probe.observe.mockResolvedValue({ ok: false, reason: "ELOOP: too many symbolic links" });

		expect(await refuse(mutate(write(PAYLOAD)), probe)).toEqual({
			code: "invalid",
			message: "invalid write target: could not resolve write target: ELOOP: too many symbolic links",
		});
	});

	test("overlapping source and destination roots are refused in both phases", async () => {
		for (const request of PHASES) {
			const refusal = await refuse({ ...request, destinationRoot: `${SOURCE_ROOT}/destination` });

			expect(refusal?.message).toBe("invalid write target: source and destination roots overlap");
		}
	});

	test("a symbolic link is refused in both phases", async () => {
		for (const request of PHASES) {
			const probe = makeWriteTargetProbe({ observed: { [PAYLOAD]: { symbolicLink: true } } });

			expect((await refuse(request, probe))?.message).toBe(
				`invalid write target: destination payload write target is a symbolic link: ${PAYLOAD}`,
			);
		}
	});

	test("a path resolving outside the destination root is refused", async () => {
		const probe = makeWriteTargetProbe({ observed: { [PAYLOAD]: { resolvedPath: OUTSIDE } } });

		expect((await refuse(read(PAYLOAD), probe))?.message).toBe(
			`invalid write target: read path escapes destination root: ${PAYLOAD}`,
		);
		expect((await refuse(mutate(write(PAYLOAD)), probe))?.message).toBe(
			`invalid write target: destination payload write target escapes destination root: ${PAYLOAD}`,
		);
	});

	test("a bindings file that is a link or resolves outside the destination is refused in both phases", async () => {
		const reading = read(BINDINGS_PATH, "bindings");
		const writing = mutate(write(BINDINGS_PATH, "bindings"));
		const linked = makeWriteTargetProbe({ observed: { [BINDINGS_PATH]: { symbolicLink: true } } });
		const escaping = makeWriteTargetProbe({ observed: { [BINDINGS_PATH]: { resolvedPath: OUTSIDE } } });

		for (const request of [reading, writing]) {
			expect((await refuse(request, linked))?.message).toBe(
				`invalid write target: bindings write target is a symbolic link: ${BINDINGS_PATH}`,
			);
		}
		expect((await refuse(reading, escaping))?.message).toBe(
			`invalid write target: read path escapes destination root: ${BINDINGS_PATH}`,
		);
		expect((await refuse(writing, escaping))?.message).toBe(
			`invalid write target: bindings write target escapes destination root: ${BINDINGS_PATH}`,
		);
	});

	// Source: requirement R11 of the core-synchronization feature.
	test("a sync report that is a link or resolves outside the destination is refused", async () => {
		const report = `${DESTINATION_ROOT}/.aicore/sync-report.md`;
		const writing = mutate(write(report, "report"));
		const linked = makeWriteTargetProbe({ observed: { [report]: { symbolicLink: true } } });
		const escaping = makeWriteTargetProbe({ observed: { [report]: { resolvedPath: OUTSIDE } } });

		expect((await refuse(writing, linked))?.message).toBe(
			`invalid write target: sync report write target is a symbolic link: ${report}`,
		);
		expect((await refuse(writing, escaping))?.message).toBe(
			`invalid write target: sync report write target escapes destination root: ${report}`,
		);
	});

	test("a path resolving inside the source tree is refused", async () => {
		const probe = makeWriteTargetProbe({
			observed: { [BINDINGS_PATH]: { resolvedPath: `${SOURCE_ROOT}/.aicore/core.yaml` } },
		});

		expect((await refuse(mutate(write(BINDINGS_PATH, "bindings")), probe))?.message).toBe(
			`invalid write target: bindings write target resolves inside source tree: ${BINDINGS_PATH}`,
		);
	});

	test("a payload that is a directory is refused for a read and for a write", async () => {
		const probe = makeWriteTargetProbe({ observed: { [PAYLOAD]: DIRECTORY } });

		expect((await refuse(read(PAYLOAD), probe))?.message).toBe(
			`invalid write target: read path is not a regular file: ${PAYLOAD}`,
		);
		expect((await refuse(mutate(write(PAYLOAD)), probe))?.message).toBe(
			`invalid write target: destination payload write target is not a regular file: ${PAYLOAD}`,
		);
	});

	test("the secret setup's read and write leave a directory for the write itself to report", async () => {
		const probe = makeWriteTargetProbe({ observed: { [IGNORE]: DIRECTORY } });

		expect(await refuse(read(IGNORE, "secret"), probe)).toBeNull();
		expect(await refuse(mutate(write(IGNORE, "secret")), probe)).toBeNull();
	});

	test("a directory creation over a file is refused", async () => {
		const probe = makeWriteTargetProbe({ observed: { [SECRETS]: FILE } });

		const refusal = await refuse(mutate({ path: SECRETS, kind: "directory-create", owner: "directory" }), probe);

		expect(refusal?.message).toBe(`invalid write target: directory write target is not a directory: ${SECRETS}`);
	});

	test("a write, delete or secret target sharing a source file's inode is refused", async () => {
		const shared = { ...FILE, identity: IDENTITY };
		const cases = [
			{ mutation: write(PAYLOAD), kind: "destination payload" },
			{ mutation: { path: PAYLOAD, kind: "file-delete", owner: "payload" }, kind: "destination payload" },
			{ mutation: write(IGNORE, "secret"), kind: "secret" },
		] as const;
		for (const { mutation, kind } of cases) {
			const probe = makeWriteTargetProbe({
				observed: { [mutation.path]: shared },
				sourceFileIdentities: [IDENTITY],
			});

			expect((await refuse(mutate(mutation), probe))?.message).toBe(
				`invalid write target: ${kind} write target shares a source-tree file inode: ${mutation.path}`,
			);
		}
	});

	test("two declared outputs sharing one inode are refused", async () => {
		const second = `${DESTINATION_ROOT}/second.md`;
		const shared = { ...FILE, identity: IDENTITY };
		const probe = makeWriteTargetProbe({ observed: { [PAYLOAD]: shared, [second]: shared } });

		expect((await refuse(mutate(write(PAYLOAD), write(second)), probe))?.message).toBe(
			`invalid write target: distinct write targets share a filesystem inode: ${PAYLOAD} and ${second}`,
		);
	});

	test("two owners resolving to one path are refused", async () => {
		expect((await refuse(mutate(write(PAYLOAD), write(PAYLOAD, "bindings"))))?.message).toBe(
			`invalid write target: distinct write targets alias after resolution: ${PAYLOAD} and ${PAYLOAD}`,
		);
	});
});
