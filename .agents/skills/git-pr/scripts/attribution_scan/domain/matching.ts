/** Match attribution lines and report policy exclusions in validated content. */

import { CHANGED_FILE_SURFACE } from "./records.ts";
import type { Artifact, AttributionPolicy, Exclusion, Match, ScanResult, Snapshot } from "./records.ts";

// Deliberate: every Unicode line terminator counts as a break for attribution scanning.
// oxlint-disable-next-line no-control-regex
const LINE_TERMINATORS = /\r\n|[\n\v\f\r\x1c-\x1e\x85\u2028\u2029]/u;

/**
 * Split content into its lines.
 *
 * A trailing terminator does not open a new line, and empty content carries
 * no line at all, so a reported line number always names real content.
 */
export function splitLines(content: string): string[] {
	if (content === "") return [];
	const lines = content.split(LINE_TERMINATORS);
	if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
	return lines;
}

/** Find every marker and identity pair that the same line carries. */
function scanContent(
	content: string,
	surface: string,
	source: string | null,
	path: string | null,
	policy: AttributionPolicy,
): Match[] {
	const matches: Match[] = [];
	const markers = policy.markers.map((item) => [item, item.toLowerCase()] as const);
	const identities = policy.identities.map((item) => [item, item.toLowerCase()] as const);
	let lineNumber = 0;
	for (const rawLine of splitLines(content)) {
		lineNumber += 1;
		const normalizedLine = rawLine.trim().toLowerCase();
		const matchingMarkers = markers.filter(([, folded]) => normalizedLine.startsWith(folded));
		const matchingIdentities = identities.filter(([, folded]) => normalizedLine.includes(folded));
		for (const [marker] of matchingMarkers) {
			for (const [identity] of matchingIdentities) {
				matches.push({ surface, source, path, line: lineNumber, marker, identity });
			}
		}
	}
	return matches;
}

/** Scan text artifacts (such as persisted title and body) against a validated policy. */
export function scanArtifacts(artifacts: readonly Artifact[], policy: AttributionPolicy): Match[] {
	const matches: Match[] = [];
	for (const artifact of artifacts) {
		matches.push(...scanContent(artifact.content, artifact.surface, artifact.source, null, policy));
	}
	return matches;
}

/** Return ordered same-line matches and exclusions for a complete validated snapshot. */
export function scanValidatedSnapshot(snapshot: Snapshot, policy: AttributionPolicy): ScanResult {
	const matches = scanArtifacts(snapshot.artifacts, policy);
	const exclusions: Exclusion[] = [];
	const excluded = policy.selfExcludedFile.replace(/\\/gu, "/");
	for (const changedFile of snapshot.changedFiles) {
		const normalized = changedFile.path.replace(/\\/gu, "/");
		if (normalized === excluded) {
			exclusions.push({ path: changedFile.path, reason: "policy self-exclusion" });
			continue;
		}
		matches.push(...scanContent(changedFile.content, CHANGED_FILE_SURFACE, null, changedFile.path, policy));
	}
	return {
		prNumber: snapshot.prNumber,
		headSha: snapshot.headSha,
		base: snapshot.base,
		matches,
		exclusions,
	};
}
