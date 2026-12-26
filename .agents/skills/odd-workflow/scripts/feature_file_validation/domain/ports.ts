/** Domain-owned filesystem capability for durable feature-file validation. */

export interface FeatureFileSource {
	discover(target: string): readonly string[];
	read(reference: string): string;
	/** The path segments of a discovered reference, outermost first. */
	segments(reference: string): readonly string[];
}
