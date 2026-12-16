import { describe, expect, it } from "vitest";

import { ScanAttribution } from "#scripts/attribution_scan/application/scan_attribution.ts";
import { PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import { decodePolicy } from "#scripts/attribution_scan/infrastructure/adapters/policy_document.ts";
import {
	loadApprovedPolicy,
	makeAttributionLine,
	makeChangedFile,
	makeChangedFiles,
	makeCompleteSnapshot,
	makeMalformedPolicy,
	makeSnapshotWithArtifactContent,
	scanAttribution,
} from "#tests/support/verification-fixtures.ts";

describe("attribution policy validation and self-exclusion", () => {
	it("points self_excluded_file at git-pr references/_attribution-patterns.json and excludes only that exact path", () => {
		const policy = loadApprovedPolicy();
		expect(policy.self_excluded_file).toBe(".agents/skills/git-pr/references/_attribution-patterns.json");

		const matchingLine = makeAttributionLine(policy);
		const snapshot = makeSnapshotWithArtifactContent(
			"pr-title",
			"",
			makeChangedFiles(
				makeChangedFile(policy.self_excluded_file, matchingLine),
				makeChangedFile(`./${policy.self_excluded_file}`, matchingLine),
			),
		);

		const result = scanAttribution(snapshot, policy);

		expect(result.exclusions).toEqual([{ path: policy.self_excluded_file, reason: "policy self-exclusion" }]);
		expect(result.matches.map((match) => match.path)).toEqual([`./${policy.self_excluded_file}`]);
	});

	it("normalizes the slash direction of the excluded path", () => {
		const policy = loadApprovedPolicy();
		const windowsPath = policy.self_excluded_file.replace(/\//gu, "\\");
		const snapshot = makeSnapshotWithArtifactContent(
			"pr-title",
			"",
			makeChangedFiles(makeChangedFile(windowsPath, makeAttributionLine(policy))),
		);

		const result = scanAttribution(snapshot, policy);

		expect(result.exclusions).toEqual([{ path: windowsPath, reason: "policy self-exclusion" }]);
		expect(result.matches).toEqual([]);
	});

	it("rejects a malformed policy with empty markers or identities", () => {
		const policy = loadApprovedPolicy();
		const decoded = decodePolicy(makeMalformedPolicy(policy, "identities"));
		expect(decoded instanceof PolicyValidationError).toBe(false);
		if (decoded instanceof PolicyValidationError) return;

		const result = new ScanAttribution().execute({ snapshot: makeCompleteSnapshot(null), policy: decoded });

		expect(result).toBeInstanceOf(PolicyValidationError);
		expect(result).toMatchObject({
			code: "POLICY_INVALID",
			message: "policy identities must be a non-empty string list",
		});
	});
});
