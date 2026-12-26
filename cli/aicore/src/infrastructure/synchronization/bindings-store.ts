/**
 * Infrastructure: the persisted bindings document.
 *
 * The adapter reads the file, hands the YAML text to the document reader, and
 * hands the parsed data to the document mapping, which answers `null` for a
 * malformed one.
 */

import { bindingsRecord, parseBindingsDocument } from "#infrastructure/adapters/bindings-document.ts";
import type { BindingsDocument } from "#domain/synchronization/bindings.ts";
import type { BindingsStore } from "#domain/synchronization/ports.ts";

import { readTextFile, writeTextFile } from "./local-files.ts";
import { readDocumentText, writeBindingsDocument } from "./yaml-document.ts";

export class YamlBindingsStore implements BindingsStore {
	async load(path: string): Promise<BindingsDocument | null> {
		const text = await readTextFile(path);
		if (text === null) {
			return null;
		}
		return parseBindingsDocument(readDocumentText(text));
	}

	async save(path: string, document: BindingsDocument): Promise<void> {
		await writeTextFile(path, writeBindingsDocument(bindingsRecord(document)));
	}
}
