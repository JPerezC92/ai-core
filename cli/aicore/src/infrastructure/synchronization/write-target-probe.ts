/**
 * Infrastructure: observing the filesystem facts the write-target preflight judges.
 *
 * It reports whether a path is a symlink, whether it is a regular file, its
 * resolved location and its device/inode identity. The application chooses the
 * paths and the domain rule decides: a fabricated or omitted observation would
 * let an unsafe target through.
 */

import type { BigIntStats } from "node:fs";
import { lstat, readdir, realpath, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

import type {
	WriteTargetCandidate,
	WriteTargetProbe,
	WriteTargetProbeRequest,
	WriteTargetProbeResult,
} from "#domain/synchronization/ports.ts";
import { type FileIdentity, pathIdentity, type WriteTargetObservation } from "#domain/synchronization/write-targets.ts";

import { isFileSystemError, isMissing } from "./local-files.ts";

export class LocalWriteTargetProbe implements WriteTargetProbe {
	/**
	 * A path the filesystem refuses to resolve is answered as a reason, because
	 * the preflight refuses it; any other exception is a programming fault and
	 * propagates unchanged.
	 */
	async observe(request: WriteTargetProbeRequest): Promise<WriteTargetProbeResult> {
		try {
			const sourceRoot = await realPathOf(request.sourceRoot);
			const destinationRoot = await realPathOf(request.destinationRoot);
			const targets: WriteTargetObservation[] = [];
			for (const candidate of request.targets) {
				targets.push(await observe(candidate));
			}
			const identities = request.sourceIdentities ? await sourceFileIdentities(request.sourceRoot) : [];
			return {
				ok: true,
				facts: { sourceRoot, destinationRoot, sourceFileIdentities: identities, targets },
			};
		} catch (error) {
			if (!isFileSystemError(error)) {
				throw error;
			}
			return { ok: false, reason: error instanceof Error ? error.message : String(error) };
		}
	}
}

/**
 * Observe one write target.
 *
 * `symlink` is read with `lstat` so a link to a file is still a link, and the
 * rest with `stat`, which follows it: the preflight refuses both shapes.
 */
async function observe(candidate: WriteTargetCandidate): Promise<WriteTargetObservation> {
	const { path } = candidate;
	const link = await lstatOrNull(path);
	const observed = await statOrNull(path);
	return {
		...candidate,
		resolvedPath: await realPathOf(path),
		lexicalPath: pathIdentity(path),
		symbolicLink: link?.isSymbolicLink() ?? false,
		exists: observed !== null,
		regularFile: observed?.isFile() ?? false,
		directory: observed?.isDirectory() ?? false,
		identity: identityOf(observed),
	};
}

/**
 * Collect every regular file's identity reachable under the source root.
 *
 * Symlinked directories are followed, with a cycle guard, because a hard link or
 * a symlinked tree must not let a destination payload mutate a source file.
 * An identity is reported only when the filesystem reports a non-zero inode.
 */
async function sourceFileIdentities(root: string): Promise<readonly FileIdentity[]> {
	const rootStat = await statOrNull(root);
	if (rootStat === null) {
		return [];
	}
	const rootIdentity = identityOf(rootStat);
	if (rootStat.isFile()) {
		return rootIdentity === null ? [] : [rootIdentity];
	}
	if (!rootStat.isDirectory()) {
		return [];
	}

	const identities: FileIdentity[] = [];
	const visitedIdentities = new Set<string>();
	const visitedPaths = new Set<string>([resolve(root)]);
	if (rootIdentity !== null) {
		visitedIdentities.add(identityKey(rootIdentity));
	}
	const directories: string[] = [root];
	while (directories.length > 0) {
		const directory = directories.pop();
		if (directory === undefined) {
			break;
		}
		for (const entry of await readdir(directory, { withFileTypes: true })) {
			const path = join(directory, entry.name);
			const observed = await statOrNull(path);
			if (observed === null) {
				continue;
			}
			const identity = identityOf(observed);
			if (observed.isDirectory()) {
				if (identity !== null) {
					const key = identityKey(identity);
					if (visitedIdentities.has(key)) {
						continue;
					}
					visitedIdentities.add(key);
				} else {
					const absolute = resolve(path);
					if (visitedPaths.has(absolute)) {
						continue;
					}
					visitedPaths.add(absolute);
				}
				directories.push(path);
				continue;
			}
			if (observed.isFile() && identity !== null) {
				identities.push(identity);
			}
		}
	}
	return identities;
}

async function lstatOrNull(path: string) {
	try {
		return await lstat(path);
	} catch (error) {
		if (isMissing(error)) {
			return null;
		}
		throw error;
	}
}

async function statOrNull(path: string) {
	try {
		return await stat(path, { bigint: true });
	} catch (error) {
		if (isMissing(error)) {
			return null;
		}
		throw error;
	}
}

function identityOf(observed: BigIntStats | null): FileIdentity | null {
	if (observed === null || observed.ino === 0n) {
		return null;
	}
	return { device: observed.dev, inode: observed.ino };
}

function identityKey(identity: FileIdentity): string {
	return `${identity.device.toString()}:${identity.inode.toString()}`;
}

/**
 * Resolve a path with every symlink followed, without requiring it to exist.
 *
 * The nearest existing ancestor is resolved by the platform and the remaining
 * segments are appended, so a target that does not exist yet is still located —
 * which is exactly the escape and source-containment checks' question.
 */
async function realPathOf(path: string): Promise<string> {
	try {
		return await realpath(path);
	} catch (error) {
		if (!isMissing(error)) {
			throw error;
		}
		const parent = dirname(path);
		if (parent === path) {
			return path;
		}
		return join(await realPathOf(parent), basename(path));
	}
}
