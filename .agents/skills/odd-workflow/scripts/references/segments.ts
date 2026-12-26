import { normalize, parse, sep } from "node:path";

/** The host's path segments of a reference, its root first when it has one. */
export function pathSegments(reference: string): string[] {
	const normalized = normalize(reference);
	const root = parse(normalized).root;
	const parts = normalized.slice(root.length).split(sep).filter(Boolean);
	return root ? [root, ...parts] : parts;
}
