import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

import type { CitationLocation } from "#scripts/incident_workflow_pkg/domain/citations.ts";
import type { TicketFiles } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { isMissing, statOrMissing } from "./path_stat.ts";

/**
 * Follow a citation one segment at a time, so `..` leaves the folder a link
 * leads to and not the folder that holds the link.
 */
function resolveSegments(root: string, value: string): string {
	let current = root;
	const parts = sep === "\\" ? value.split(/[\\/]/) : value.split("/");
	for (const part of parts) {
		if (part === "" || part === ".") continue;
		if (part === "..") {
			current = dirname(current);
			continue;
		}
		const candidate = join(current, part);
		try {
			current = realpathSync(candidate);
		} catch (error) {
			if (!isMissing(error)) throw error;
			current = candidate;
		}
	}
	return current;
}

function slashed(path: string): string {
	return path.split(sep).join("/");
}

export class TicketFilesystem implements TicketFiles {
	readText(ticketDir: string, path: string): string {
		return readFileSync(join(ticketDir, path), "utf8");
	}

	isFile(ticketDir: string, path: string): boolean {
		return statOrMissing(join(ticketDir, path))?.isFile() ?? false;
	}

	isDirectory(ticketDir: string, path: string): boolean {
		return statOrMissing(join(ticketDir, path))?.isDirectory() ?? false;
	}

	listEntries(ticketDir: string, path: string): string[] {
		return this.isDirectory(ticketDir, path) ? readdirSync(join(ticketDir, path)) : [];
	}

	listFilesUnder(ticketDir: string, path: string): string[] {
		if (!this.isDirectory(ticketDir, path)) return [];
		const found: string[] = [];
		const visit = (directory: string): void => {
			for (const entry of readdirSync(directory, { withFileTypes: true })) {
				const entryPath = join(directory, entry.name);
				if (entry.isDirectory()) visit(entryPath);
				else if (statOrMissing(entryPath)?.isFile()) found.push(slashed(relative(ticketDir, entryPath)));
			}
		};
		visit(join(ticketDir, path));
		return found;
	}

	locateCitation(ticketDir: string, citation: string): CitationLocation {
		if (isAbsolute(citation)) return { kind: "absolute" };
		const root = realpathSync(ticketDir);
		const route = relative(root, resolveSegments(root, citation));
		// On Windows, `relative` answers with an absolute path when the two are on different drives.
		return { kind: "relative", fromTicket: isAbsolute(route) ? null : slashed(route) };
	}
}
