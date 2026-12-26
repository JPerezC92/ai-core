/** Validate selected durable feature files through an injected source port. */

import type { FeatureFileSource } from "#scripts/feature_file_validation/domain/ports.ts";
import {
	InvalidFeatureFileError,
	NoFeatureFileDocumentsError,
	ValidFeatureFile,
} from "#scripts/feature_file_validation/domain/records.ts";
import type { FeatureFileValidationResult } from "#scripts/feature_file_validation/domain/records.ts";
import { assessFeatureFile } from "#scripts/feature_file_validation/domain/feature_file_document.ts";
import { isTemplateReference, sortReferences } from "#scripts/references/order.ts";
import type { PathComparisonPolicy } from "#scripts/references/order.ts";

export class ValidateFeatureFiles {
	readonly #source: FeatureFileSource;
	readonly #pathComparisonPolicy: PathComparisonPolicy;

	constructor(source: FeatureFileSource, pathComparisonPolicy: PathComparisonPolicy) {
		this.#source = source;
		this.#pathComparisonPolicy = pathComparisonPolicy;
	}

	*execute(target: string): IterableIterator<FeatureFileValidationResult> {
		const segmentsOf = (reference: string) => this.#source.segments(reference);
		const references = sortReferences(this.#source.discover(target), segmentsOf, this.#pathComparisonPolicy).filter(
			(reference) => !isTemplateReference(segmentsOf(reference)),
		);
		if (references.length === 0) {
			yield new NoFeatureFileDocumentsError();
			return;
		}

		for (const reference of references) {
			const assessment = assessFeatureFile(this.#source.read(reference));
			if (assessment.findings.length > 0 || assessment.status === null) {
				yield new InvalidFeatureFileError(reference, assessment.findings);
			} else {
				yield new ValidFeatureFile(reference, assessment.status);
			}
		}
	}
}
