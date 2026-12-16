/** Run pre-publication local Git inventory collection and attribution scanning in memory. */

import { ScanAttribution } from "#scripts/attribution_scan/application/scan_attribution.ts";
import { PolicyValidationError, SnapshotValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { Snapshot } from "#scripts/attribution_scan/domain/records.ts";
import { validateGeneratedBody } from "#scripts/pr_content/domain/body_format.ts";
import type { PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import { matchesHeadSha, validatePublication } from "#scripts/pr_content/domain/validation.ts";
import { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import type { AttributionPolicyReader, GitInventoryPort, TextReader } from "#scripts/pr_verification/domain/ports.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { LocalCheckResult } from "#scripts/pr_verification/domain/records.ts";

/**
 * Validate the living publication JSON, verify optional rendered body parity and HEAD alignment,
 * collect the Git commit/file inventory and scan every artifact in memory with zero snapshot files.
 */
export class CheckLocalPublication {
	readonly #readPublication: PublicationReader;
	readonly #render: PublicationRenderer;
	readonly #readPolicy: AttributionPolicyReader;
	readonly #gitReader: GitInventoryPort;
	readonly #readBody: TextReader;

	constructor(
		readPublication: PublicationReader,
		render: PublicationRenderer,
		readPolicy: AttributionPolicyReader,
		gitReader: GitInventoryPort,
		readBody: TextReader,
	) {
		this.#readPublication = readPublication;
		this.#render = render;
		this.#readPolicy = readPolicy;
		this.#gitReader = gitReader;
		this.#readBody = readBody;
	}

	execute(input: {
		readonly inputPath: string;
		readonly base: string;
		readonly policyPath: string;
		readonly bodyPath?: string;
	}): LocalCheckResult | VerificationError {
		const supplied = this.#readPublication(input.inputPath);
		if (isPublicationError(supplied)) return new VerificationError(supplied.code, supplied.message);
		const publication = validatePublication(supplied);
		if (isPublicationError(publication)) return new VerificationError(publication.code, publication.message);

		const renderedBody = this.#render(publication);
		const malformed = validateGeneratedBody(renderedBody, publication);
		if (malformed !== undefined) return new VerificationError(malformed.code, malformed.message);

		if (input.bodyPath !== undefined) {
			const onDiskBody = this.#readBody(input.bodyPath);
			if (onDiskBody !== renderedBody) {
				return new VerificationError("BODY_STALE", "rendered body file differs from the publication input");
			}
		}

		const prNumber = publication.review?.prNumber ?? null;
		const collected = new CollectLocalInventory(this.#gitReader).execute(prNumber, input.base);
		if (collected instanceof VerificationError) return collected;

		if (
			publication.review !== undefined &&
			!matchesHeadSha(collected.inventory.head_sha, publication.review.headSha)
		) {
			return new VerificationError(
				"HEAD_MISMATCH",
				"local HEAD does not match review.headSha in the publication input",
			);
		}

		const titleSource = prNumber === null ? "PR title" : `PR #${prNumber} title`;
		const bodySource = prNumber === null ? "PR body" : `PR #${prNumber} body`;
		const snapshot: Snapshot = {
			schema: collected.inventory.schema,
			pr_number: collected.inventory.pr_number,
			head_sha: collected.inventory.head_sha,
			base: collected.inventory.base,
			artifacts: [
				{ surface: "pr-title", source: titleSource, content: publication.title },
				{ surface: "pr-body", source: bodySource, content: renderedBody },
				...collected.inventory.commit_messages,
			],
			changed_files: collected.inventory.changed_files,
		};

		const policy = this.#readPolicy(input.policyPath);
		if (policy instanceof PolicyValidationError) return new VerificationError(policy.code, policy.message);

		const scan = new ScanAttribution().execute({ snapshot, policy });
		if (scan instanceof PolicyValidationError || scan instanceof SnapshotValidationError) {
			return new VerificationError(scan.code, scan.message);
		}
		if (scan.matches.length > 0) {
			return new VerificationError("ATTRIBUTION_DETECTED", "attribution match detected", {
				pr_number: scan.pr_number,
				head_sha: scan.head_sha,
				base: scan.base,
				matches: scan.matches,
				exclusions: scan.exclusions,
			});
		}

		return {
			status: "clean",
			command: "check-local",
			pr_number: scan.pr_number,
			head_sha: scan.head_sha,
			base: scan.base,
			matches: [],
			exclusions: scan.exclusions,
		};
	}
}
