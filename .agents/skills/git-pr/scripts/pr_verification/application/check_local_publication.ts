/** Run pre-publication local Git inventory collection and attribution scanning in memory. */

import { scanValidatedSnapshot } from "#scripts/attribution_scan/domain/matching.ts";
import { ARTIFACT_SURFACE, PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { Snapshot } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy, validateSnapshot } from "#scripts/attribution_scan/domain/validation.ts";
import { validateGeneratedBody } from "#scripts/pr_content/domain/body_format.ts";
import { declaredDebtIds, debtEntries, parseDebtDestination } from "#scripts/pr_content/domain/debt.ts";
import { branchNameViolation, conventionalTitleViolation } from "#scripts/pr_content/domain/naming.ts";
import type { PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import { matchesHeadSha, validatePublication } from "#scripts/pr_content/domain/validation.ts";
import type { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import type {
	AttributionPolicyReader,
	CommittedFileReader,
	TextReader,
} from "#scripts/pr_verification/domain/ports.ts";
import { VERIFICATION_CODE, VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { LocalCheckResult } from "#scripts/pr_verification/domain/records.ts";

/**
 * Validate the living publication JSON, verify optional rendered body parity and HEAD alignment,
 * collect the Git commit/file inventory and scan every artifact in memory with zero snapshot files.
 */
export class CheckLocalPublication {
	readonly #readPublication: PublicationReader;
	readonly #render: PublicationRenderer;
	readonly #readPolicy: AttributionPolicyReader;
	readonly #collectInventory: Pick<CollectLocalInventory, "execute">;
	readonly #committedFiles: CommittedFileReader;
	readonly #readBody: TextReader;

	constructor(
		readPublication: PublicationReader,
		render: PublicationRenderer,
		readPolicy: AttributionPolicyReader,
		collectInventory: Pick<CollectLocalInventory, "execute">,
		committedFiles: CommittedFileReader,
		readBody: TextReader,
	) {
		this.#readPublication = readPublication;
		this.#render = render;
		this.#readPolicy = readPolicy;
		this.#collectInventory = collectInventory;
		this.#committedFiles = committedFiles;
		this.#readBody = readBody;
	}

	execute(input: {
		readonly inputPath: string;
		readonly base: string;
		readonly policyPath: string;
		readonly bodyPath?: string;
	}): LocalCheckResult | VerificationError {
		const supplied = this.#readPublication.read(input.inputPath);
		if (isPublicationError(supplied)) return new VerificationError(supplied.code, supplied.message);
		const publication = validatePublication(supplied);
		if (isPublicationError(publication)) return new VerificationError(publication.code, publication.message);

		const renderedBody = this.#render.render(publication);
		const malformed = validateGeneratedBody(renderedBody, publication);
		if (malformed !== undefined) return new VerificationError(malformed.code, malformed.message);

		if (input.bodyPath !== undefined) {
			const onDiskBody = this.#readBody.readText(input.bodyPath);
			if (onDiskBody !== renderedBody) {
				return new VerificationError(
					VERIFICATION_CODE.bodyStale,
					"rendered body file differs from the publication input",
				);
			}
		}

		const prNumber = publication.review?.prNumber ?? null;
		const inventory = this.#collectInventory.execute(prNumber, input.base);
		if (inventory instanceof VerificationError) return inventory;

		if (publication.review !== undefined && !matchesHeadSha(inventory.headSha, publication.review.headSha)) {
			return new VerificationError(
				VERIFICATION_CODE.headMismatch,
				"local HEAD does not match review.headSha in the publication input",
			);
		}

		if (inventory.branch === null) {
			return new VerificationError(
				VERIFICATION_CODE.branchNameInvalid,
				"a checked-out branch named type/scope/description is required",
			);
		}
		const branchViolation = branchNameViolation(inventory.branch);
		if (branchViolation !== undefined) {
			return new VerificationError(
				VERIFICATION_CODE.branchNameInvalid,
				`the current branch name ${JSON.stringify(inventory.branch)} ${branchViolation}`,
			);
		}
		for (const subject of inventory.nonMergeSubjects) {
			const subjectViolation = conventionalTitleViolation(subject);
			if (subjectViolation !== undefined) {
				return new VerificationError(
					VERIFICATION_CODE.commitSubjectInvalid,
					`the commit subject ${JSON.stringify(subject)} ${subjectViolation}`,
				);
			}
		}

		if (publication.review !== undefined) {
			for (const entry of debtEntries(publication.review)) {
				const reference = parseDebtDestination(entry.destination);
				if (reference === undefined) {
					return new VerificationError(
						VERIFICATION_CODE.debtEntryMissing,
						"every debt destination must name the register file and a DEBT identifier",
					);
				}
				const register = this.#committedFiles.readFileIfPresent(inventory.headSha, reference.path);
				if (register === null) {
					return new VerificationError(
						VERIFICATION_CODE.debtEntryMissing,
						`the debt register file is not committed at HEAD: ${reference.path}`,
					);
				}
				const declared = declaredDebtIds(register);
				for (const id of reference.ids) {
					if (!declared.has(id)) {
						return new VerificationError(
							VERIFICATION_CODE.debtEntryMissing,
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
			prNumber: inventory.prNumber,
			headSha: inventory.headSha,
			base: inventory.base,
			artifacts: [
				{ surface: ARTIFACT_SURFACE.prTitle, source: titleSource, content: publication.title },
				{ surface: ARTIFACT_SURFACE.prBody, source: bodySource, content: renderedBody },
				...inventory.commitMessages,
			],
			changedFiles: inventory.changedFiles,
		};

		const snapshotFailure = validateSnapshot(snapshot);
		if (snapshotFailure !== undefined) return new VerificationError(snapshotFailure.code, snapshotFailure.message);

		const policy = this.#readPolicy.readPolicy(input.policyPath);
		if (policy instanceof PolicyValidationError) return new VerificationError(policy.code, policy.message);
		const policyFailure = validatePolicy(policy);
		if (policyFailure !== undefined) return new VerificationError(policyFailure.code, policyFailure.message);

		const scan = scanValidatedSnapshot(snapshot, policy);
		if (scan.matches.length > 0) {
			return new VerificationError(VERIFICATION_CODE.attributionDetected, "attribution match detected", {
				prNumber: scan.prNumber,
				headSha: scan.headSha,
				base: scan.base,
				matches: scan.matches,
				exclusions: scan.exclusions,
			});
		}

		return {
			prNumber: scan.prNumber,
			headSha: scan.headSha,
			base: scan.base,
			matches: [],
			exclusions: scan.exclusions,
		};
	}
}
