/** Render one validated publication body atomically from a supplied JSON publication input. */

import { validateGeneratedBody } from "#scripts/pr_content/domain/body_format.ts";
import type { AtomicArtifactWriter, PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import type { PublicationError, RenderedPublication } from "#scripts/pr_content/domain/records.ts";
import { validatePublication } from "#scripts/pr_content/domain/validation.ts";

/**
 * Validate the publication input, render its canonical body and overwrite the target body file
 * atomically without writing any receipt sidecar.
 */
export class RenderPublication {
	readonly #read: PublicationReader;
	readonly #write: AtomicArtifactWriter;
	readonly #render: PublicationRenderer;

	constructor(read: PublicationReader, write: AtomicArtifactWriter, render: PublicationRenderer) {
		this.#read = read;
		this.#write = write;
		this.#render = render;
	}

	execute(input: { readonly inputPath: string; readonly bodyPath: string }): RenderedPublication | PublicationError {
		const supplied = this.#read(input.inputPath);
		if (isPublicationError(supplied)) return supplied;
		const publication = validatePublication(supplied);
		if (isPublicationError(publication)) return publication;

		const body = this.#render(publication);
		const malformed = validateGeneratedBody(body, publication);
		if (malformed !== undefined) return malformed;

		this.#write(input.bodyPath, body);
		return {
			status: "prepared",
			command: "render",
			title: publication.title,
			...(publication.review === undefined ? {} : { headSha: publication.review.headSha }),
			...(publication.review?.prNumber === undefined ? {} : { prNumber: publication.review.prNumber }),
		};
	}
}
