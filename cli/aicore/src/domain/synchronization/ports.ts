/**
 * The synchronization domain's ports.
 *
 * Each port is one external capability expressed in domain types: a persisted
 * bindings document, the clearance registry, the read-only source tree, the
 * destination's files, path/layout questions, and the write-target preflight.
 * Implementations live in infrastructure; the application sees only these.
 */

import type { BindingsDeclaration, BindingsDocument } from "./bindings.ts";
import type { ClearanceDeclaration } from "./clearance-declaration.ts";
import type { MutationOwner, WriteTargetFacts, WriteTargetKind } from "./write-targets.ts";

/** The clearance registry, read from the source root. */
export type ClearanceLoad = {
	/** What the registry declares, not yet admitted; `null` when absent or unreadable. */
	readonly declarations: readonly ClearanceDeclaration[] | null;
	/** Whether the registry file exists at all. */
	readonly exists: boolean;
	/** Why a present registry could not be read, or `null` when it could. */
	readonly reason: string | null;
};

export interface BindingsStore {
	/** Read what the bindings document declares; `null` when absent or not of the document's shape. */
	load(path: string): Promise<BindingsDeclaration | null>;
	/** Write the bindings document, creating its directory when absent. */
	save(path: string, document: BindingsDocument): Promise<void>;
}

export interface ClearanceStore {
	load(sourceRoot: string): Promise<ClearanceLoad>;
}

/** The read-only source tree. */
export interface SourceFiles {
	/** Read a source file's bytes verbatim, without decoding. */
	readBytes(path: string): Promise<Uint8Array | null>;
	/** Read a source file's whole text, without newline translation. */
	readText(path: string): Promise<string | null>;
}

/** The destination's files. */
export interface DestinationFiles {
	readText(path: string): Promise<string | null>;
	readBytes(path: string): Promise<Uint8Array | null>;
	/** Write text, terminating every line in LF. */
	writeText(path: string, content: string): Promise<void>;
	/** Write bytes exactly as given. */
	writeBytes(path: string, content: Uint8Array): Promise<void>;
	/** Remove one managed file; an already-absent path is not an error. */
	remove(path: string): Promise<void>;
}

/** Ordered payload effects used to project the root before any mutation. */
export type PlannedPayload =
	| { readonly kind: "text-write"; readonly path: string; readonly content: string }
	| { readonly kind: "byte-write"; readonly path: string; readonly content: Uint8Array }
	| { readonly kind: "file-delete"; readonly path: string };

/** Path and layout questions about the two roots. */
export interface FilesystemLayout {
	exists(path: string): Promise<boolean>;
	isFile(path: string): Promise<boolean>;
	ensureDirectory(path: string): Promise<void>;
	/** Join a relative POSIX path onto a root path. */
	join(root: string, relative: string): string;
	/** The directory that contains `path`. */
	parent(path: string): string;
	/**
	 * The files a distribution set may contain under `root`, as root-relative
	 * POSIX paths.
	 *
	 * Every path returned is a regular file, and no path a distribution set
	 * excludes (`excludedFromDistribution` in the clearance domain) is returned:
	 * dependency installation directories, the version-control directory,
	 * interpreter caches, and symbolic links and junctions, which are never
	 * followed. An implementation is bound by that rule, not by "every file on
	 * disk".
	 */
	enumerateFilesUnder(root: string): Promise<readonly string[]>;
}

/** One path whose contents a command reads, with the owner of that path. */
export type PlannedRead = {
	readonly path: string;
	/**
	 * The owner of the read path.
	 *
	 * The owner is what the read phase tolerates: the secret setup's own ignore
	 * file may be a directory, because the write that follows it is the
	 * operation that reports the filesystem's refusal. Every other owner still
	 * refuses a directory before the read happens.
	 */
	readonly owner: MutationOwner;
};

/** One effective filesystem mutation to validate before it is performed. */
export type PlannedMutation = {
	readonly path: string;
	readonly kind: "file-write" | "file-delete" | "directory-create";
	/**
	 * The owner of the changed path.
	 *
	 * Two mutations of the same owner may resolve to one path — the root
	 * runtime file is both a payload destination and an inventory-owned path —
	 * while two different owners may not.
	 */
	readonly owner: MutationOwner;
};

/** One path to observe on behalf of the preflight. */
export type WriteTargetCandidate = {
	readonly kind: WriteTargetKind;
	readonly path: string;
	/** A directory creation requires a directory rather than a regular file. */
	readonly directoryTarget?: boolean;
};

/** Which paths of which two roots a preflight needs observed. */
export type WriteTargetProbeRequest = {
	readonly sourceRoot: string;
	readonly destinationRoot: string;
	readonly targets: readonly WriteTargetCandidate[];
	/** Whether to collect the source files' identities, which only writes are judged against. */
	readonly sourceIdentities: boolean;
};

/** The observed facts, or why the filesystem refused to answer. */
export type WriteTargetProbeResult =
	| { readonly ok: true; readonly facts: WriteTargetFacts }
	| { readonly ok: false; readonly reason: string };

export interface WriteTargetProbe {
	observe(request: WriteTargetProbeRequest): Promise<WriteTargetProbeResult>;
}

/** The outcome of writing a blocked run's destination-local report. */
export type SyncReportWrite =
	| { readonly ok: true; readonly path: string }
	| { readonly ok: false; readonly reason: string };

export interface SyncReportWriter {
	/**
	 * Write the blocked run's report at `path` and return that path, or report
	 * why it could not be written. The write follows links, so the caller clears
	 * the path through the write-target preflight first.
	 *
	 * A report is a diagnostic, never the run's safety guarantee: when the
	 * destination refuses the write, the refusal is a value so the caller can
	 * still state the collisions. Any other exception stays an exception.
	 */
	write(path: string, report: string): Promise<SyncReportWrite>;
}
