/** Domain-owned capability contracts for supplied publication input and atomic body rendering. */

import type { Publication, PublicationError } from "#scripts/pr_content/domain/records.ts";

export interface PublicationReader {
	/**
	 * Read the publication input supplied at a caller-named path.
	 *
	 * The implementation decodes and maps the supplied bytes; a missing or unreadable path is a
	 * boundary failure, so it is thrown, while an invalid document is returned as a business refusal.
	 */
	read(path: string): Publication | PublicationError;
}

export interface AtomicArtifactWriter {
	/**
	 * Atomically write or replace the rendered body artifact at the caller-named path.
	 *
	 * An unusable parent directory or filesystem error is a boundary failure and throws.
	 */
	write(path: string, content: string): void;
}

export interface PublicationRenderer {
	/** Render one validated publication record as the canonical body. */
	render(publication: Publication): string;
}
