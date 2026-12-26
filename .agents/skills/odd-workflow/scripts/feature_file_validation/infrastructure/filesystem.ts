/** Read durable feature-file candidates and strict UTF-8 contents. */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, normalize, parse, sep } from "node:path";
import { TextDecoder } from "node:util";
import { pathSegments } from "#scripts/references/segments.ts";
import type { FeatureFileSource } from "#scripts/feature_file_validation/domain/ports.ts";

function normalizeReference(reference: string): string {
	const normalized = normalize(reference);
	const root = parse(normalized).root;
	if (!root && normalized === ".") return normalized;
	if (normalized === root) return normalized;
	return normalized.replace(new RegExp(`${sep.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}{1,}$`, "u"), "");
}

function isDirectory(target: string): boolean {
	try {
		return statSync(target).isDirectory();
	} catch (error) {
		// An absent path is reported by the read that follows; any other stat failure is the cause itself.
		const { code } = error as NodeJS.ErrnoException;
		if (code === "ENOENT" || code === "ENOTDIR") return false;
		throw error;
	}
}

export class FilesystemFeatureFileSource implements FeatureFileSource {
	segments(reference: string): string[] {
		return pathSegments(reference);
	}

	discover(target: string): string[] {
		if (isDirectory(target)) {
			const caseInsensitive = process.platform === "win32";
			return readdirSync(target)
				.filter((name) => (caseInsensitive ? name.toLowerCase().endsWith(".md") : name.endsWith(".md")))
				.map((name) => normalizeReference(join(target, name)));
		}
		return [normalizeReference(target)];
	}

	read(reference: string): string {
		return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(reference));
	}
}
