/** Validate selected feature documents through an injected source port. */

import type { FeatureSource } from "#scripts/feature_validation/domain/ports.ts";
import {
	InvalidFeatureError,
	NoFeatureDocumentsError,
	ValidFeature,
} from "#scripts/feature_validation/domain/records.ts";
import type { FeatureValidationResult } from "#scripts/feature_validation/domain/records.ts";
import { validateFeature } from "#scripts/feature_validation/domain/feature_document.ts";
import { isTemplateReference, sortReferences } from "#scripts/references/order.ts";
import type { PathComparisonPolicy } from "#scripts/references/order.ts";

export class ValidateFeatures {
	readonly #source: FeatureSource;
	readonly #pathComparisonPolicy: PathComparisonPolicy;

	constructor(source: FeatureSource, pathComparisonPolicy: PathComparisonPolicy) {
		this.#source = source;
		this.#pathComparisonPolicy = pathComparisonPolicy;
	}

	*execute(target: string): IterableIterator<FeatureValidationResult> {
		const segmentsOf = (reference: string) => this.#source.segments(reference);
		const references = sortReferences(this.#source.discover(target), segmentsOf, this.#pathComparisonPolicy).filter(
			(reference) => !isTemplateReference(segmentsOf(reference)),
		);
		if (references.length === 0) {
			yield new NoFeatureDocumentsError();
			return;
		}

		for (const reference of references) {
			const findings = validateFeature(this.#source.read(reference));
			if (findings.length > 0) {
				yield new InvalidFeatureError(reference, findings);
			} else {
				yield new ValidFeature(reference);
			}
		}
	}
}
