/** Shared test data for the durable feature-file validator: documents and a fake source port. */

import { mock } from "vitest-mock-extended";
import type { FeatureFileSource } from "#scripts/feature_file_validation/domain/ports.ts";

/** A durable feature file that satisfies every anatomy rule. */
export function makeFeatureFile(status = "partial"): string {
	return [
		"# Sample feature",
		"",
		"The feature states what it is in one paragraph.",
		"",
		`**Status:** ${status}`,
		"",
		"## Requirements",
		"",
		"- [x] R1 — the requirement remains true.",
		"- [ ] R2 — another requirement remains true.",
		"",
	].join("\n");
}

/**
 * A durable feature file whose declared status and requirement mark carry an
 * apostrophe, so both are reported wrapped in double quotes.
 */
export function makeApostropheFeatureFile(): string {
	return [
		"# Sample feature",
		"",
		"The feature states what it is in one paragraph.",
		"",
		"**Status:** achieved's",
		"",
		"## Requirements",
		"",
		"- [ ] R1 `owner's mark` — the requirement remains true.",
		"- [ ] R2 — another requirement remains true.",
		"",
	].join("\n");
}

/** The candidate references of a fixture and the documents behind them. */
export type FeatureFileFixture = {
	readonly references: string[];
	readonly documents: Map<string, string>;
};

/** A directory holding a template and two files. */
export function featureFileDirectoryFixture(): FeatureFileFixture {
	return {
		references: ["features/z.md", "features/_template.md", "features/a.md"],
		documents: new Map([
			["features/a.md", makeFeatureFile()],
			["features/z.md", makeFeatureFile()],
		]),
	};
}

/** A directory holding only the template. */
export function featureFileTemplateOnlyFixture(): FeatureFileFixture {
	return { references: ["features/_template.md"], documents: new Map() };
}

/** A single file with the given declared status. */
export function featureFileSingleFixture(status = "partial"): FeatureFileFixture {
	return {
		references: ["features/a.md"],
		documents: new Map([["features/a.md", makeFeatureFile(status)]]),
	};
}

/** A single file whose declared status and requirement mark carry an apostrophe. */
export function featureFileApostropheFixture(): FeatureFileFixture {
	return {
		references: ["features/a.md"],
		documents: new Map([["features/a.md", makeApostropheFeatureFile()]]),
	};
}

/** Two files whose case-sensitive order differs from their case-insensitive order. */
export function featureFileCaseOrderFixture(): FeatureFileFixture {
	return {
		references: ["features/B.md", "features/a.md"],
		documents: new Map([
			["features/B.md", makeFeatureFile()],
			["features/a.md", makeFeatureFile()],
		]),
	};
}

/** Two files where reading the later one fails. */
export function featureFileFailingFixture(): FeatureFileFixture {
	return {
		references: ["features/z.md", "features/a.md"],
		documents: new Map([["features/a.md", makeFeatureFile()]]),
	};
}

/** The reference whose read fails when a source carries a read failure. */
const FAILING_REFERENCE = "features/z.md";

/** A mocked feature-file source over in-memory documents. */
export function makeFeatureFileSource(references: string[], documents: Map<string, string>, readFailure?: Error) {
	const source = mock<FeatureFileSource>();
	source.segments.mockImplementation((reference) => reference.split("/").filter(Boolean));
	source.discover.mockImplementation(() => [...references]);
	source.read.mockImplementation((reference) => {
		if (reference === FAILING_REFERENCE && readFailure) throw readFailure;
		const document = documents.get(reference);
		if (document === undefined) throw new Error(`missing fixture: ${reference}`);
		return document;
	});
	return source;
}

/** The references a mocked source was asked to read, in order. */
export function readsOf(source: { read: { mock: { calls: string[][] } } }): string[] {
	return source.read.mock.calls.map(([reference]) => reference!);
}
