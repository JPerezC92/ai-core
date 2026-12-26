import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

import type { RegisterInitializationPorts } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { readProblemRows } from "./records.ts";

/** Register storage under one repository root; a relative port path resolves against it. */
export function registerFilesystem(repoRoot: string): RegisterInitializationPorts {
	const resolve = (path: string): string => (isAbsolute(path) ? path : join(repoRoot, path));
	return {
		isFile: (path) => existsSync(resolve(path)),
		readText: (path) => readFileSync(resolve(path), "utf8"),
		writeText: (path, content) => {
			writeFileSync(resolve(path), content, "utf8");
		},
		ensureDirectory: (path) => {
			mkdirSync(resolve(path), { recursive: true });
		},
		loadProblemRows: (path) =>
			existsSync(resolve(path)) ? readProblemRows(readFileSync(resolve(path), "utf8")) : null,
	};
}
