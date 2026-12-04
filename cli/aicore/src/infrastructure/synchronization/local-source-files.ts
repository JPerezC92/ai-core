/**
 * Infrastructure: the read-only source tree.
 *
 * Bytes are read exactly as stored, without newline translation or decoding, and
 * nothing here writes to the source.
 */

import type { SourceFiles } from "#domain/synchronization/ports.ts";

import { readBytesFile, readTextFile } from "./local-files.ts";

export class LocalSourceFiles implements SourceFiles {
	async readBytes(path: string): Promise<Uint8Array | null> {
		return readBytesFile(path);
	}

	async readText(path: string): Promise<string | null> {
		return readTextFile(path);
	}
}
