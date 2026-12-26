/** Filesystem reference helpers shared by the ODD feature sources. */

import { statSync } from "node:fs";
import { normalize, parse, sep } from "node:path";

/** Normalizes a reference's separators and drops trailing ones, keeping a root or a lone `.` whole. */
export function normalizeReference(reference: string): string {
	const normalized = normalize(reference);
	const root = parse(normalized).root;
	if (!root && normalized === ".") return normalized;
	if (normalized === root) return normalized;
	return normalized.replace(new RegExp(`${sep.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}{1,}$`, "u"), "");
}

/** Reports a directory; an absent target is false so the read that follows reports it. */
export function isDirectory(target: string): boolean {
	try {
		return statSync(target).isDirectory();
	} catch (error) {
		// An absent path is reported by the read that follows; any other stat failure is the cause itself.
		const { code } = error as NodeJS.ErrnoException;
		if (code === "ENOENT" || code === "ENOTDIR") return false;
		throw error;
	}
}
