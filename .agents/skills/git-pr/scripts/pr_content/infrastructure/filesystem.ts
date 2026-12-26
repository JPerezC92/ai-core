/** Read supplied inputs and atomically write rendered pull-request bodies. */

import { randomBytes } from "node:crypto";
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { PUBLICATION_CODE, publicationError } from "#scripts/pr_content/domain/records.ts";
import type { Publication, PublicationError } from "#scripts/pr_content/domain/records.ts";
import { mapPublication } from "#scripts/pr_content/infrastructure/adapters/publication_record.ts";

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
function decodeUtf8Strict(raw: Buffer): string {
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

/**
 * Write UTF-8 text atomically to a sibling temporary file and replace the target path.
 *
 * The parent directory must already exist so the writer never creates an unverified path outside
 * the caller's delivery directory.
 */
export function writeArtifactAtomically(path: string, content: string): void {
	const parent = dirname(path);
	const tempPath = join(parent, `.${basename(path)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`);
	try {
		writeFileSync(tempPath, content, { encoding: "utf8", flag: "wx" });
	} catch (error) {
		const errno = error as NodeJS.ErrnoException;
		throw new InputOutputFailure(errno.message, errno.code);
	}
	try {
		renameSync(tempPath, path);
	} catch (error) {
		try {
			unlinkSync(tempPath);
		} catch {
			// Best-effort cleanup of the staging temp file before propagating the rename error.
		}
		const errno = error as NodeJS.ErrnoException;
		throw new InputOutputFailure(errno.message, errno.code);
	}
}

/**
 * Read the supplied publication input and map it to typed records.
 *
 * An unreadable path is a boundary failure and throws; an invalid document is a business
 * refusal and is returned as a value.
 */
export function readPublicationInput(path: string): Publication | PublicationError {
	let bytes: Buffer;
	try {
		bytes = readFileSync(path);
	} catch (error) {
		const errno = error as NodeJS.ErrnoException;
		throw new InputOutputFailure(errno.message, errno.code);
	}
	let value: unknown;
	try {
		value = JSON.parse(decodeUtf8Strict(bytes));
	} catch {
		return publicationError(PUBLICATION_CODE.inputInvalid, "valid JSON publication required");
	}
	return mapPublication(value);
}
