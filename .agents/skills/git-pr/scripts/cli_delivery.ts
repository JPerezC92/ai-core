/** Shared delivery-edge units for the pull-request publication CLI. */

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Serialize one JSON value with sorted object keys and two-space indentation. */
export function toSortedJson(value: unknown): string {
	const render = (item: unknown, depth: number): string => {
		if (Array.isArray(item)) {
			if (item.length === 0) return "[]";
			const pad = "  ".repeat(depth + 1);
			const entries = item.map((entry) => `${pad}${render(entry, depth + 1)}`);
			return `[\n${entries.join(",\n")}\n${"  ".repeat(depth)}]`;
		}
		if (item !== null && typeof item === "object") {
			const record = item as Record<string, unknown>;
			const keys = Object.keys(record).sort();
			if (keys.length === 0) return "{}";
			const pad = "  ".repeat(depth + 1);
			const entries = keys.map((key) => `${pad}${JSON.stringify(key)}: ${render(record[key], depth + 1)}`);
			return `{\n${entries.join(",\n")}\n${"  ".repeat(depth)}}`;
		}
		return JSON.stringify(item) ?? "null";
	};
	return render(value, 0);
}

export function printOut(text: string): void {
	process.stdout.write(text);
}

export function printError(text: string): void {
	process.stderr.write(text);
}

export function isDirectExecution(callerModuleUrl: string): boolean {
	const entry = process.argv[1];
	return entry !== undefined && pathToFileURL(resolve(entry)).href === callerModuleUrl;
}
