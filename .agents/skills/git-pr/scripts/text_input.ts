/** Strict UTF-8 text input shared by every feature, and the failure it reports. */

import { readFileSync } from "node:fs";

/** Report a filesystem or strict-UTF-8 decoding error as an input/output boundary failure. */
export class InputOutputFailure extends Error {
	readonly code: string | undefined;

	constructor(message: string, code?: string) {
		super(message);
		this.name = "InputOutputFailure";
		this.code = code;
	}
}

/** Decode bytes strictly as UTF-8 without stripping a byte-order mark. */
export function decodeUtf8Strict(raw: Buffer): string {
	return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
}

/** Read UTF-8 bytes from a file path without newline or BOM translation. */
export function readText(path: string): string {
	let raw: Buffer;
	try {
		raw = readFileSync(path);
	} catch (error) {
		const errno = error as NodeJS.ErrnoException;
		throw new InputOutputFailure(errno.message, errno.code);
	}
	try {
		return decodeUtf8Strict(raw);
	} catch {
		throw new InputOutputFailure("the encoded data was not valid for encoding utf-8");
	}
}

/** Read UTF-8 bytes from standard input without newline or BOM translation. */
export function readStdinText(): string {
	let raw: Buffer;
	try {
		raw = readFileSync(0);
	} catch (error) {
		const errno = error as NodeJS.ErrnoException;
		throw new InputOutputFailure(errno.message, errno.code);
	}
	try {
		return decodeUtf8Strict(raw);
	} catch {
		throw new InputOutputFailure("the encoded data was not valid for encoding utf-8");
	}
}
