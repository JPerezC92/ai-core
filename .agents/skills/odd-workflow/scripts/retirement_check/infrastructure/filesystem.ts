/** Read task-record candidates and strict UTF-8 contents from the local filesystem. */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, normalize } from "node:path";
import { TextDecoder } from "node:util";
import { isMarkdownName } from "#scripts/references/order.ts";
import { pathSegments } from "#scripts/references/segments.ts";
import type { RetirementSource } from "#scripts/retirement_check/domain/ports.ts";

export class FilesystemRetirementSource implements RetirementSource {
	segments(reference: string): string[] {
		return pathSegments(reference);
	}

	discover(target: string): string[] {
		// A missing target throws here: listing it as a record would end the report successfully.
		if (!statSync(target).isDirectory()) return [normalize(target)];
		return readdirSync(target)
			.filter(isMarkdownName)
			.map((name) => normalize(join(target, name)));
	}

	read(reference: string): string {
		return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(reference));
	}
}
