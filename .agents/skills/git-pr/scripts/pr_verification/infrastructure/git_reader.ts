/** Read local Git inventory through argv-only commands with no network or GitHub access. */

import { spawnSync } from "node:child_process";

import type { GitInventoryPort } from "#scripts/pr_verification/domain/ports.ts";

const GIT_EXECUTABLE = "git";

/**
 * Configuration every read applies to its own invocation.
 *
 * `core.longpaths` is supplied as an argv override, never written to a
 * repository or user configuration: a Windows destination whose nested paths
 * exceed the legacy path limit resolves its committed files without a manual,
 * non-portable setup step.
 */
const GIT_READ_CONFIG_OVERRIDES: readonly string[] = ["-c", "core.longpaths=true"];

/** Compose one read's argv: the fixed configuration overrides, then the subcommand arguments. */
function buildGitArguments(arguments_: readonly string[]): string[] {
	return [...GIT_READ_CONFIG_OVERRIDES, ...arguments_];
}

const COMMAND_TIMEOUT_SECONDS = 120;

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

interface GitCommandResult {
	readonly status: number;
	readonly stdout: Buffer;
	readonly stderr: Buffer;
}

/** Report an unavailable or failing Git process as a boundary failure, not a business value. */
export class GitBoundaryError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "GitBoundaryError";
	}
}

/** Decode captured Git output strictly so no content is silently replaced. */
function decodeGitOutput(raw: Buffer): string {
	try {
		return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
	} catch {
		throw new GitBoundaryError("git output was not valid UTF-8");
	}
}

/** Map NUL-separated name-status fields to a status and destination-path pair. */
export function parseStatusEntries(text: string): Array<[string, string]> {
	const fields = text.split("\0");
	const entries: Array<[string, string]> = [];
	let index = 0;
	while (index < fields.length) {
		const status = fields[index] ?? "";
		index += 1;
		if (status === "") continue;
		const width = status.charAt(0) === "R" || status.charAt(0) === "C" ? 2 : 1;
		const paths = fields.slice(index, index + width);
		const destination = paths[paths.length - 1];
		if (paths.length !== width || destination === undefined || destination === "") {
			throw new GitBoundaryError("git name-status output was malformed");
		}
		entries.push([status, destination]);
		index += width;
	}
	return entries;
}

/** The field Git writes instead of a line count for a binary change. */
const BINARY_NUMSTAT_FIELD = "-";

/** Map NUL-separated numstat entries to the paths Git reports as binary. */
export function parseBinaryNumstat(text: string): string[] {
	const paths: string[] = [];
	for (const entry of text.split("\0")) {
		if (entry === "") continue;
		const addedEnd = entry.indexOf("\t");
		const deletedEnd = entry.indexOf("\t", addedEnd + 1);
		if (addedEnd <= 0 || deletedEnd <= addedEnd) {
			throw new GitBoundaryError("git numstat output was malformed");
		}
		const path = entry.slice(deletedEnd + 1);
		if (path === "") {
			throw new GitBoundaryError("git numstat output was malformed");
		}
		const binary =
			entry.slice(0, addedEnd) === BINARY_NUMSTAT_FIELD &&
			entry.slice(addedEnd + 1, deletedEnd) === BINARY_NUMSTAT_FIELD;
		if (binary) paths.push(path);
	}
	return paths;
}

function revisionRange(ancestor: string, head: string): string {
	return `${ancestor}..${head}`;
}

export class GitReader implements GitInventoryPort {
	readonly #cwd: string | undefined;
	readonly #executable: string | undefined;

	constructor(options: { cwd?: string; executable?: string } = {}) {
		this.#cwd = options.cwd;
		this.#executable = options.executable;
	}

	resolveCommit(revision: string): string | null {
		const completed = this.#run(["rev-parse", "--verify", revision], true);
		if (completed.status !== 0) return null;
		const commit = decodeGitOutput(completed.stdout).trim();
		return commit === "" ? null : commit;
	}

	mergeBase(first: string, second: string): string | null {
		const completed = this.#run(["merge-base", first, second], true);
		if (completed.status !== 0) return null;
		const ancestor = decodeGitOutput(completed.stdout).trim();
		return ancestor === "" ? null : ancestor;
	}

	currentBranch(): string | null {
		const completed = this.#run(["symbolic-ref", "--quiet", "--short", "HEAD"], true);
		if (completed.status !== 0) return null;
		const branch = decodeGitOutput(completed.stdout).trim();
		return branch === "" ? null : branch;
	}

	listCommits(ancestor: string, head: string): string[] {
		const completed = this.#run(["rev-list", revisionRange(ancestor, head)]);
		return decodeGitOutput(completed.stdout)
			.split("\n")
			.filter((line) => line !== "");
	}

	listNonMergeSubjects(ancestor: string, head: string): string[] {
		const completed = this.#run(["log", "--no-merges", "--format=%s%x00", revisionRange(ancestor, head)]);
		if (completed.stdout.length === 0) return [];
		const lines = decodeGitOutput(completed.stdout).split("\n");
		// Git terminates each formatted commit with a newline and no trailing one for an empty range.
		if (lines[lines.length - 1] === "") lines.pop();
		return lines.map((line) => (line.endsWith("\0") ? line.slice(0, -1) : line));
	}

	readMessage(commit: string): string {
		const completed = this.#run(["log", "--format=%B", "-1", commit]);
		return decodeGitOutput(completed.stdout).replace(/\n+$/u, "");
	}

	listChangedPaths(ancestor: string, head: string): string[] {
		const completed = this.#run(["diff", "--name-only", "-z", revisionRange(ancestor, head)]);
		return decodeGitOutput(completed.stdout)
			.split("\0")
			.filter((path) => path !== "");
	}

	listDeletedPaths(ancestor: string, head: string): string[] {
		const completed = this.#run(["diff", "--name-status", "-z", revisionRange(ancestor, head)]);
		const entries = parseStatusEntries(decodeGitOutput(completed.stdout));
		return entries.filter(([status]) => status.endsWith("D")).map(([, path]) => path);
	}

	listBinaryPaths(ancestor: string, head: string): string[] {
		const completed = this.#run(["diff", "--numstat", "-z", "--no-renames", revisionRange(ancestor, head)]);
		return parseBinaryNumstat(decodeGitOutput(completed.stdout));
	}

	readFile(commit: string, path: string): string {
		const completed = this.#run(["show", `${commit}:${path}`]);
		return decodeGitOutput(completed.stdout);
	}

	readFileIfPresent(commit: string, path: string): string | null {
		const completed = this.#run(["show", `${commit}:${path}`], true);
		if (completed.status !== 0) return null;
		return decodeGitOutput(completed.stdout);
	}

	/** Run one read-only Git argv with no shell, no optional locks and a bounded timeout. */
	#run(arguments_: readonly string[], allowFailure = false): GitCommandResult {
		const completed = spawnSync(this.#executable ?? GIT_EXECUTABLE, buildGitArguments(arguments_), {
			cwd: this.#cwd,
			encoding: "buffer",
			shell: false,
			timeout: COMMAND_TIMEOUT_SECONDS * 1000,
			maxBuffer: MAX_OUTPUT_BYTES,
			env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
			windowsHide: true,
		});
		if (completed.error) {
			const code = (completed.error as NodeJS.ErrnoException).code;
			if (code === "ENOENT") {
				throw new GitBoundaryError(`${GIT_EXECUTABLE} executable was not found on PATH`);
			}
			throw new GitBoundaryError(`${GIT_EXECUTABLE} could not be executed: ${completed.error.message}`);
		}
		const status = completed.status ?? 1;
		if (status !== 0 && !allowFailure) {
			const detail = decodeGitOutput(completed.stderr).trim();
			throw new GitBoundaryError(`${GIT_EXECUTABLE} exited with ${status}: ${detail}`);
		}
		return { status, stdout: completed.stdout, stderr: completed.stderr };
	}
}
