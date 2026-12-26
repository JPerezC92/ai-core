/** Ports the application operation depends on; adapters live in infrastructure. */

import type { DiscoverResult, DomainError, EditorEntry, EditorProjection, FileTarget, Policy } from "./models.ts";

export interface PolicyPort {
	load(path: string): Policy | DomainError;
}

export interface FilePort {
	discover(roots: readonly string[]): DiscoverResult;
	readBytes(target: FileTarget): Uint8Array | DomainError;
	loadEditorEntries(path: string, projection: EditorProjection): Record<string, EditorEntry> | DomainError;
}
