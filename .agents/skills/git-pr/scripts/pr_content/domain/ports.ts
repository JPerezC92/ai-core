/** Domain-owned capability contracts for supplied publication input and atomic body rendering. */

import type { Publication, PublicationError } from "#scripts/pr_content/domain/records.ts";

/**
 * Read the publication input supplied at a caller-named path.
 *
 * The implementation decodes and maps the supplied bytes; a missing or unreadable path is a
 * boundary failure, so it is thrown, while an invalid document is returned as a business refusal.
 */
export type PublicationReader = (path: string) => Publication | PublicationError;

/**
 * Atomically write or replace the rendered body artifact at the caller-named path.
 *
 * An unusable parent directory or filesystem error is a boundary failure and throws.
 */
export type AtomicArtifactWriter = (path: string, content: string) => void;

/** Render one validated publication record as the canonical body. */
export type PublicationRenderer = (publication: Publication) => string;
