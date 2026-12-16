import { describe, expect, it } from "vitest";

import { PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy } from "#scripts/attribution_scan/domain/validation.ts";
import {
	makeAttributionLine,
	makeAttributionPolicy,
	makeChangedFile,
	makeChangedFiles,
	makeSnapshotWithArtifactContent,
	scanValidated,
} from "#tests/support/verification-fixtures.ts";

describe("attribution policy validation and self-exclusion", () => {
	it("excludes only the exact policy self_excluded_file path without matching a dot-prefixed copy", () => {
		const policy = makeAttributionPolicy();
		const matchingLine = makeAttributionLine(policy);
		const snapshot = makeSnapshotWithArtifactContent(
			"pr-title",
			"",
			makeChangedFiles(
				makeChangedFile(policy.self_excluded_file, matchingLine),
				makeChangedFile(`./${policy.self_excluded_file}`, matchingLine),
			),
		);

		const result = scanValidated(snapshot, policy);

		expect(result.exclusions).toEqual([{ path: policy.self_excluded_file, reason: "policy self-exclusion" }]);
		expect(result.matches.map((match) => match.path)).toEqual([`./${policy.self_excluded_file}`]);
	});

	it("normalizes the slash direction of the excluded path", () => {
		const policy = makeAttributionPolicy();
		const windowsPath = policy.self_excluded_file.replace(/\//gu, "\\");
		const snapshot = makeSnapshotWithArtifactContent(
			"pr-title",
			"",
			makeChangedFiles(makeChangedFile(windowsPath, makeAttributionLine(policy))),
		);

		const result = scanValidated(snapshot, policy);

		expect(result.exclusions).toEqual([{ path: windowsPath, reason: "policy self-exclusion" }]);
		expect(result.matches).toEqual([]);
	});

	it("rejects policies with invalid schema, blank exclusion path, or empty marker or identity lists", () => {
		const base = makeAttributionPolicy();

		const invalidSchema = validatePolicy({ ...base, schema: 2 });
		expect(invalidSchema).toBeInstanceOf(PolicyValidationError);
		expect(invalidSchema).toMatchObject({ code: "POLICY_INVALID", message: "policy schema must be 1" });

		const emptyPath = validatePolicy({ ...base, self_excluded_file: "   " });
		expect(emptyPath).toMatchObject({
			code: "POLICY_INVALID",
			message: "policy self_excluded_file must be a non-empty string",
		});

		const emptyMarkers = validatePolicy({ ...base, markers: [] });
		expect(emptyMarkers).toMatchObject({
			code: "POLICY_INVALID",
			message: "policy markers must be a non-empty string list",
		});

		const emptyIdentities = validatePolicy({ ...base, identities: [] });
		expect(emptyIdentities).toMatchObject({
			code: "POLICY_INVALID",
			message: "policy identities must be a non-empty string list",
		});
	});
});
