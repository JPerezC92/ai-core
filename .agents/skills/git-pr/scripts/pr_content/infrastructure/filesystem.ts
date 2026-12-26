/** Read the supplied publication input and atomically write rendered pull-request bodies. */

import { randomBytes } from "node:crypto";
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { PUBLICATION_CODE, publicationError } from "#scripts/pr_content/domain/records.ts";
import type { Publication, PublicationError } from "#scripts/pr_content/domain/records.ts";
import { mapPublication } from "#scripts/pr_content/infrastructure/adapters/publication_record.ts";
import { InputOutputFailure, decodeUtf8Strict } from "#scripts/text_input.ts";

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
