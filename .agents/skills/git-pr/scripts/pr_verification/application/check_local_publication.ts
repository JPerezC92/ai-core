/** Run pre-publication local Git inventory collection and attribution scanning in memory. */

import { scanValidatedSnapshot } from "#scripts/attribution_scan/domain/matching.ts";
import { PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { Snapshot } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy, validateSnapshot } from "#scripts/attribution_scan/domain/validation.ts";
import { validateGeneratedBody } from "#scripts/pr_content/domain/body_format.ts";
import { declaredDebtIds, debtEntries, parseDebtDestination } from "#scripts/pr_content/domain/debt.ts";
import { branchNameViolation, conventionalTitleViolation } from "#scripts/pr_content/domain/naming.ts";
import type { PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import { matchesHeadSha, validatePublication } from "#scripts/pr_content/domain/validation.ts";
import type { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import type { AttributionPolicyReader, TextReader } from "#scripts/pr_verification/domain/ports.ts";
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
	readonly #collectInventory: Pick<CollectLocalInventory, "execute" | "readCommittedFile">;
	readonly #readBody: TextReader;

	constructor(
		readPublication: PublicationReader,
		render: PublicationRenderer,
		readPolicy: AttributionPolicyReader,
		collectInventory: Pick<CollectLocalInventory, "execute" | "readCommittedFile">,
		readBody: TextReader,
	) {
		this.#readPublication = readPublication;
		this.#render = render;
		this.#readPolicy = readPolicy;
		this.#collectInventory = collectInventory;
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
		const inventory = this.#collectInventory.execute(prNumber, input.base);
		if (inventory instanceof VerificationError) return inventory;

		if (publication.review !== undefined && !matchesHeadSha(inventory.head_sha, publication.review.headSha)) {
			return new VerificationError(
				"HEAD_MISMATCH",
				"local HEAD does not match review.headSha in the publication input",
			);
		}

		if (inventory.branch === null) {
			return new VerificationError(
				"BRANCH_NAME_INVALID",
				"a checked-out branch named type/scope/description is required",
			);
		}
		const branchViolation = branchNameViolation(inventory.branch);
		if (branchViolation !== undefined) {
			return new VerificationError(
				"BRANCH_NAME_INVALID",
				`the current branch name ${JSON.stringify(inventory.branch)} ${branchViolation}`,
			);
		}
		for (const subject of inventory.non_merge_subjects) {
			const subjectViolation = conventionalTitleViolation(subject);
			if (subjectViolation !== undefined) {
				return new VerificationError(
					"COMMIT_SUBJECT_INVALID",
					`the commit subject ${JSON.stringify(subject)} ${subjectViolation}`,
				);
			}
		}

		if (publication.review !== undefined) {
			for (const entry of debtEntries(publication.review)) {
				const reference = parseDebtDestination(entry.destination);
				if (reference === undefined) {
					return new VerificationError(
						"DEBT_ENTRY_MISSING",
						"every debt destination must name the register file and a DEBT identifier",
					);
				}
				const register = this.#collectInventory.readCommittedFile(inventory.head_sha, reference.path);
				if (register === null) {
					return new VerificationError(
						"DEBT_ENTRY_MISSING",
						`the debt register file is not committed at HEAD: ${reference.path}`,
					);
				}
				const declared = declaredDebtIds(register);
				for (const id of reference.ids) {
					if (!declared.has(id)) {
						return new VerificationError(
							"DEBT_ENTRY_MISSING",
							`the debt register does not contain ${id}: ${reference.path}`,
						);
					}
				}
			}
		}

		const titleSource = prNumber === null ? "PR title" : `PR #${prNumber} title`;
		const bodySource = prNumber === null ? "PR body" : `PR #${prNumber} body`;
		const snapshot: Snapshot = {
			schema: inventory.schema,
			pr_number: inventory.pr_number,
			head_sha: inventory.head_sha,
			base: inventory.base,
			artifacts: [
				{ surface: "pr-title", source: titleSource, content: publication.title },
				{ surface: "pr-body", source: bodySource, content: renderedBody },
				...inventory.commit_messages,
			],
			changed_files: inventory.changed_files,
		};

		const snapshotFailure = validateSnapshot(snapshot);
		if (snapshotFailure !== undefined) return new VerificationError(snapshotFailure.code, snapshotFailure.message);

		const policy = this.#readPolicy(input.policyPath);
		if (policy instanceof PolicyValidationError) return new VerificationError(policy.code, policy.message);
		const policyFailure = validatePolicy(policy);
		if (policyFailure !== undefined) return new VerificationError(policyFailure.code, policyFailure.message);

		const scan = scanValidatedSnapshot(snapshot, policy);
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
