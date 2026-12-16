import { describe, expect, it } from "vitest";

import {
	FIXTURE_HEAD_SHA,
	makeAttributionLine,
	makeAttributionPolicy,
	makeCaseFoldedAttributionLine,
	makeCaseFoldedIdentityPolicy,
	makeChangedFile,
	makeChangedFiles,
	makeMultilineMatchingContents,
	makeOrdinaryIdentityMention,
	makeSnapshotWithArtifactContent,
	scanValidated,
} from "#tests/support/verification-fixtures.ts";

const EXPECTED_OVERLAPS: Readonly<Record<string, readonly string[]>> = {
	"GitHub Copilot": ["GitHub Copilot", "Copilot"],
};

describe("attribution matching", () => {
	it("matches every policy marker and identity pair carried on the same line", () => {
		const policy = makeAttributionPolicy();

		for (const [markerIndex, marker] of policy.markers.entries()) {
			for (const [identityIndex, identity] of policy.identities.entries()) {
				const line = makeAttributionLine(policy, markerIndex, identityIndex);
				const snapshot = makeSnapshotWithArtifactContent(
					"commit-message",
					line,
					makeChangedFiles(makeChangedFile()),
				);

				const result = scanValidated(snapshot, policy);
				const reportedIdentities = EXPECTED_OVERLAPS[identity] ?? [identity];

				expect(result.matches).toEqual(
					reportedIdentities.map((reportedIdentity) => ({
						surface: "commit-message",
						source: FIXTURE_HEAD_SHA,
						path: null,
						line: 1,
						marker,
						identity: reportedIdentity,
					})),
				);
			}
		}
	});

	it("does not match an ordinary identity mention without a marker", () => {
		const policy = makeAttributionPolicy();
		const snapshot = makeSnapshotWithArtifactContent(
			"pr-body",
			makeOrdinaryIdentityMention(policy),
			makeChangedFiles(makeChangedFile()),
		);

		expect(scanValidated(snapshot, policy).matches).toEqual([]);
	});

	it("matches case-insensitively and reports surface, source, path and line without source text", () => {
		const policy = makeAttributionPolicy();
		const { artifactContent, fileContent } = makeMultilineMatchingContents(policy);
		const snapshot = makeSnapshotWithArtifactContent(
			"commit-message",
			artifactContent,
			makeChangedFiles(makeChangedFile("src/example.py", fileContent)),
		);

		const matches = scanValidated(snapshot, policy).matches;

		expect(matches).toEqual([
			{
				surface: "commit-message",
				source: FIXTURE_HEAD_SHA,
				path: null,
				line: 3,
				marker: "Co-authored-by:",
				identity: "OpenAI",
			},
			{
				surface: "changed-file",
				source: null,
				path: "src/example.py",
				line: 2,
				marker: "Co-authored-by:",
				identity: "OpenAI",
			},
		]);
		expect(matches.every((match) => !("content" in match))).toBe(true);
	});

	it("does not fold case beyond Unicode lowercasing", () => {
		const policy = makeCaseFoldedIdentityPolicy();
		const snapshot = makeSnapshotWithArtifactContent(
			"commit-message",
			makeCaseFoldedAttributionLine(policy),
			makeChangedFiles(makeChangedFile()),
		);

		expect(scanValidated(snapshot, policy).matches).toEqual([]);
	});
});
