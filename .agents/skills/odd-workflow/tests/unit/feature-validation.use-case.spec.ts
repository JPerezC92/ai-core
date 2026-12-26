import { describe, expect, it } from "vitest";
import { ValidateFeatures } from "#scripts/feature_validation/application/validate_features.ts";
import {
	InvalidFeatureError,
	NoFeatureDocumentsError,
	ValidFeature,
} from "#scripts/feature_validation/domain/records.ts";
import type { PathComparisonPolicy } from "#scripts/references/order.ts";
import {
	makeFeatureSource,
	readsOf,
	featureCaseOrderFixture,
	featureDirectoryFixture,
	featureDuplicatedHeadingFixture,
	featureEmptyFixture,
	featureFailingFixture,
	featureSingleFixture,
	featureTemplateOnlyFixture,
} from "#tests/support/feature-fixtures.ts";

const caseSensitivePolicy: PathComparisonPolicy = { caseSensitive: true };
const caseInsensitivePolicy: PathComparisonPolicy = { caseSensitive: false };

describe("ValidateFeatures.execute", () => {
	it("sorts candidates, skips the template, and returns typed results", () => {
		const fixture = featureDirectoryFixture();
		const source = makeFeatureSource(fixture.references, fixture.documents);

		const results = [...new ValidateFeatures(source, caseSensitivePolicy).execute("features")];

		expect(readsOf(source)).toEqual(["features/a.md", "features/z.md"]);
		expect(results).toEqual([new ValidFeature("features/a.md"), new ValidFeature("features/z.md")]);
	});

	it("returns a typed no-documents result when selection is empty or template-only", () => {
		const emptyFixture = featureEmptyFixture();
		const empty = makeFeatureSource(emptyFixture.references, emptyFixture.documents);
		const templateFixture = featureTemplateOnlyFixture();
		const template = makeFeatureSource(templateFixture.references, templateFixture.documents);

		expect([...new ValidateFeatures(empty, caseSensitivePolicy).execute("features")]).toEqual([
			new NoFeatureDocumentsError(),
		]);
		expect([...new ValidateFeatures(template, caseSensitivePolicy).execute("features")]).toEqual([
			new NoFeatureDocumentsError(),
		]);
		expect(readsOf(template)).toEqual([]);
	});

	it("returns invalid outcomes with the original ordered findings", () => {
		const fixture = featureSingleFixture("Feature name");
		const source = makeFeatureSource(fixture.references, fixture.documents);

		const [result] = [...new ValidateFeatures(source, caseSensitivePolicy).execute("features")];

		expect(result).toBeInstanceOf(InvalidFeatureError);
		expect(result).toMatchObject({
			path: "features/a.md",
			findings: ["title must not be the template placeholder"],
		});
	});

	it("reports a duplicated required heading with the exact quoted text", () => {
		const fixture = featureDuplicatedHeadingFixture();
		const source = makeFeatureSource(fixture.references, fixture.documents);

		const [result] = [...new ValidateFeatures(source, caseSensitivePolicy).execute("features")];

		expect(result).toBeInstanceOf(InvalidFeatureError);
		expect(result).toMatchObject({
			path: "features/a.md",
			findings: ["heading '## Tasks' must appear exactly once; found 2"],
		});
	});

	it("yields earlier results before a later read exception", () => {
		const failure = new Error("later document cannot be read");
		const fixture = featureFailingFixture();
		const source = makeFeatureSource(fixture.references, fixture.documents, failure);
		const iterator = new ValidateFeatures(source, caseSensitivePolicy).execute("features");

		expect(iterator.next().value).toEqual(new ValidFeature("features/a.md"));
		expect(readsOf(source)).toEqual(["features/a.md"]);
		expect(() => iterator.next()).toThrow(failure);
		expect(readsOf(source)).toEqual(["features/a.md", "features/z.md"]);
	});

	it("orders references by the injected path case-sensitivity policy", () => {
		const fixture = featureCaseOrderFixture();

		const insensitive = makeFeatureSource(fixture.references, fixture.documents);
		const insensitiveResults = [...new ValidateFeatures(insensitive, caseInsensitivePolicy).execute("features")];
		expect(insensitiveResults).toHaveLength(2);
		expect(readsOf(insensitive)).toEqual(["features/a.md", "features/B.md"]);

		const sensitive = makeFeatureSource(fixture.references, fixture.documents);
		const sensitiveResults = [...new ValidateFeatures(sensitive, caseSensitivePolicy).execute("features")];
		expect(sensitiveResults).toHaveLength(2);
		expect(readsOf(sensitive)).toEqual(["features/B.md", "features/a.md"]);
	});
});
