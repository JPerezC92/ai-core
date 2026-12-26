/**
 * Shared test data for the synchronization engine's ports and documents.
 *
 * Contract T15: test data comes from a factory, never from inline literals
 * scattered across modules. The documents here are domain data — a bindings
 * document, a command request and a clearance registry — so a test states the
 * one value it varies and takes the rest from here.
 *
 * A port double is built fresh on every call, so no mock is shared between
 * cases.
 */

import { mock, type MockProxy } from "vitest-mock-extended";

import type { SynchronizationRequest } from "#application/synchronization/requests.ts";
import type { BindingsDeclaration, BindingsDocument } from "#domain/synchronization/bindings.ts";
import { mapClearanceDocument } from "#infrastructure/adapters/clearance-document.ts";
import { CLEARANCE_SCHEMA, SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import type {
	BindingsStore,
	ClearanceLoad,
	ClearanceStore,
	FilesystemLayout,
	WriteTargetProbe,
} from "#domain/synchronization/ports.ts";
import type { WriteTargetKind, WriteTargetObservation } from "#domain/synchronization/write-targets.ts";
import type { OwnershipProbe } from "#domain/ports/ownership-probe.ts";

/** The source root a run reads from. */
export const SOURCE_ROOT = "G:/projects/ai-core";

/** The destination root a run writes to. */
export const SYNCHRONIZATION_DESTINATION_ROOT = "G:/projects/destination";

/** The bindings document's path inside that destination. */
export const SYNCHRONIZATION_BINDINGS_PATH = `${SYNCHRONIZATION_DESTINATION_ROOT}/.aicore/core.yaml`;

/** The one cleared source the default documents describe. */
export const BOUND_SOURCE = "AGENTS.md";

/** A bindings document binding `AGENTS.md` to itself under one editor. */
export function makeBindingsDocument(overrides: Partial<BindingsDocument> = {}): BindingsDocument {
	return {
		editor: "opencode",
		exclude: [],
		units: [...SELECTABLE_UNITS],
		bindings: [{ source: BOUND_SOURCE, destinations: [BOUND_SOURCE], declaredMode: "raw" }],
		...overrides,
	};
}

/** One command's inputs, naming the roots and the revision a run needs. */
export function makeSynchronizationRequest(overrides: Partial<SynchronizationRequest> = {}): SynchronizationRequest {
	return {
		sourceRoot: SOURCE_ROOT,
		destinationRoot: SYNCHRONIZATION_DESTINATION_ROOT,
		bindingsPath: SYNCHRONIZATION_BINDINGS_PATH,
		editor: undefined,
		...overrides,
	};
}

/**
 * A clearance registry's text for the given cleared records.
 *
 * The document wrapper and its schema label are the factory's, so a case states
 * only the records under test and the real reader parses what a source root
 * actually holds.
 */
export function makeClearanceText(cleared: Readonly<Record<string, Readonly<Record<string, unknown>>>>): string {
	return `${JSON.stringify({ schema: CLEARANCE_SCHEMA, cleared }, null, 2)}\n`;
}

/**
 * A clearance store's load result for the given cleared records.
 *
 * A use-case case supplies the declarations its port would hand it, mapped from
 * the same factory text an integration case writes to a source root, so there is
 * one clearance document shape in the suite rather than a hand-built second one.
 */
export function makeClearanceLoad(cleared: Readonly<Record<string, Readonly<Record<string, unknown>>>>): ClearanceLoad {
	const mapped = mapClearanceDocument(JSON.parse(makeClearanceText(cleared)));
	if (!mapped.ok) {
		throw new Error(`factory clearance text is unreadable: ${mapped.reason}`);
	}
	return { declarations: mapped.declarations, exists: true, reason: null };
}

/** The destination the registry declares for `BOUND_SOURCE` once it has moved. */
export const RELOCATED_BOUND_DESTINATION = ".opencode/AGENTS.md";

/**
 * A clearance load whose `BOUND_SOURCE` record declares another destination than
 * the bindings record holds.
 *
 * A record that names its destinations names every editor, so the delivery the
 * `opencode` enrollment receives is the one that moved.
 */
export function makeRelocatedClearanceLoad(): ClearanceLoad {
	return makeClearanceLoad({
		[BOUND_SOURCE]: {
			mode: "raw",
			unit: "development",
			editors: {
				opencode: { destination: RELOCATED_BOUND_DESTINATION },
				cursor: { destination: `cursor/${BOUND_SOURCE}` },
			},
		},
	});
}

/** An `init` request over the shared synchronization request. */
export function makeEnrollmentRequest(overrides: Partial<SynchronizationRequest> = {}): SynchronizationRequest {
	return makeSynchronizationRequest(overrides);
}

/** An existence probe over a fixed set of existing absolute paths. */
export function makeOwnershipProbe(existing: readonly string[] = []): MockProxy<OwnershipProbe> {
	const probe = mock<OwnershipProbe>();
	probe.join.mockImplementation((root, path) => `${root}/${path}`);
	probe.exists.mockImplementation(async (path) => existing.includes(path));
	return probe;
}

/** What a persisted document declares for the given document. */
export function makeBindingsDeclaration(document: BindingsDocument = makeBindingsDocument()): BindingsDeclaration {
	return {
		editor: document.editor,
		exclude: document.exclude,
		units: document.units,
		bindings: document.bindings.map(({ source, destinations, declaredMode }) => ({
			source,
			destinations,
			mode: declaredMode,
		})),
	};
}

/** A bindings store holding one document. */
export function makeBindingsStore(document: BindingsDocument): MockProxy<BindingsStore> {
	const bindings = mock<BindingsStore>();
	bindings.load.mockResolvedValue(makeBindingsDeclaration(document));
	return bindings;
}

/** A clearance store answering one load result. */
export function makeClearanceStore(load: ClearanceLoad): MockProxy<ClearanceStore> {
	const clearance = mock<ClearanceStore>();
	clearance.load.mockResolvedValue(load);
	return clearance;
}

/** A layout over a fixed set of files, with the files each directory root holds. */
export function makeLayout(
	options: { readonly files?: readonly string[]; readonly roots?: Readonly<Record<string, readonly string[]>> } = {},
): MockProxy<FilesystemLayout> {
	const layout = mock<FilesystemLayout>();
	layout.join.mockImplementation((root, path) => `${root}/${path}`);
	layout.isFile.mockImplementation(async (path) => options.files?.includes(path) === true);
	layout.enumerateFilesUnder.mockImplementation(async (root) => options.roots?.[root] ?? []);
	return layout;
}

/** An observation of an absent, unaliased target inside the destination root. */
export function makeObservation(
	path: string,
	kind: WriteTargetKind = "destination payload",
	overrides: Partial<WriteTargetObservation> = {},
): WriteTargetObservation {
	return {
		kind,
		path,
		resolvedPath: path,
		lexicalPath: path,
		symbolicLink: false,
		exists: false,
		regularFile: false,
		directory: false,
		identity: null,
		...overrides,
	};
}

/**
 * A probe answering each candidate with an absent target, unless a case declares
 * what the filesystem holds at that path.
 */
export function makeWriteTargetProbe(
	options: {
		readonly observed?: Readonly<Record<string, Partial<WriteTargetObservation>>>;
		readonly sourceFileIdentities?: readonly { readonly device: bigint; readonly inode: bigint }[];
	} = {},
): MockProxy<WriteTargetProbe> {
	const probe = mock<WriteTargetProbe>();
	probe.observe.mockImplementation(async (request) => ({
		ok: true,
		facts: {
			sourceRoot: request.sourceRoot,
			destinationRoot: request.destinationRoot,
			sourceFileIdentities: options.sourceFileIdentities ?? [],
			targets: request.targets.map((candidate) => ({
				...makeObservation(candidate.path, candidate.kind, options.observed?.[candidate.path]),
				...candidate,
			})),
		},
	}));
	return probe;
}
