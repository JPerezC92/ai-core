import { statSync } from "node:fs";

/** Whether a filesystem failure only says that nothing exists at the path. */
export function isMissing(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		(error.code === "ENOENT" || error.code === "ENOTDIR")
	);
}

export function statOrMissing(path: string) {
	try {
		return statSync(path);
	} catch (error) {
		if (isMissing(error)) return undefined;
		throw error;
	}
}
