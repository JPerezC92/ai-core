/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes entry-point re-exports that no
 * caller imports. These assertions observe both validator entry-point module
 * interfaces so the re-exports cannot quietly return.
 */

import { describe, expect, it } from "vitest";

import * as validateFeatureEntry from "#scripts/validate_feature.ts";
import * as validateFeatureFileEntry from "#scripts/validate_feature_file.ts";

describe("zero-caller odd-workflow entry-point exports", () => {
	it("exposes only main from the feature validator", () => {
		expect(Object.keys(validateFeatureEntry).sort()).toEqual(["main"]);
	});

	it("exposes only main from the feature-file validator", () => {
		expect(Object.keys(validateFeatureFileEntry).sort()).toEqual(["main"]);
	});
});
