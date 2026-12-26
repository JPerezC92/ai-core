/** Read feature candidates and strict UTF-8 contents from the local filesystem. */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { TextDecoder } from "node:util";
import { isMarkdownName } from "#scripts/references/order.ts";
import { isDirectory, normalizeReference } from "#scripts/references/filesystem.ts";
import { pathSegments } from "#scripts/references/segments.ts";
import type { FeatureSource } from "#scripts/feature_validation/domain/ports.ts";

export class FilesystemFeatureSource implements FeatureSource {
	segments(reference: string): string[] {
		return pathSegments(reference);
	}

	discover(target: string): string[] {
		if (isDirectory(target)) {
			return readdirSync(target)
				.filter(isMarkdownName)
				.map((name) => normalizeReference(join(target, name)));
		}
		return [normalizeReference(target)];
	}

	read(reference: string): string {
		return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(reference));
	}
}
