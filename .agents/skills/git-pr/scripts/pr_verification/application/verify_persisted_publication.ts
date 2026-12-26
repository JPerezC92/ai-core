/** Verify a live persisted GitHub pull request directly against the living publication JSON. */

import { scanArtifacts } from "#scripts/attribution_scan/domain/matching.ts";
import { ARTIFACT_SURFACE, PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy } from "#scripts/attribution_scan/domain/validation.ts";
import { validateGeneratedBody } from "#scripts/pr_content/domain/body_format.ts";
import type { PublicationReader, PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError, PUBLICATION_CODE } from "#scripts/pr_content/domain/records.ts";
import {
	HEAD_SHA_PATTERN,
	matchesHeadSha,
	normalizeBaseBranch,
	validatePublication,
} from "#scripts/pr_content/domain/validation.ts";
import type { AttributionPolicyReader, PersistedCaptureReader } from "#scripts/pr_verification/domain/ports.ts";
import { VERIFICATION_CODE, VERIFICATION_REASON, VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { VerificationResult } from "#scripts/pr_verification/domain/records.ts";

/**
 * Confirm that the persisted pull-request capture is OPEN, matches the expected PR number,
 * immutable head SHA, base branch, title and byte-identical canonical body derived from the
 * living publication JSON, and passes an in-memory attribution scan on persisted title and body.
 */
export class VerifyPersistedPublication {
	readonly #readPublication: PublicationReader;
	readonly #render: PublicationRenderer;
	readonly #readCapture: PersistedCaptureReader;
	readonly #readPolicy: AttributionPolicyReader;

	constructor(
		readPublication: PublicationReader,
		render: PublicationRenderer,
		readCapture: PersistedCaptureReader,
		readPolicy: AttributionPolicyReader,
	) {
		this.#readPublication = readPublication;
		this.#render = render;
		this.#readCapture = readCapture;
		this.#readPolicy = readPolicy;
	}

	execute(input: {
		readonly inputPath: string;
		readonly policyPath: string;
		readonly expectedPrNumber?: number;
		readonly expectedHead?: string;
	}): VerificationResult | VerificationError {
		const supplied = this.#readPublication.read(input.inputPath);
		if (isPublicationError(supplied)) return new VerificationError(supplied.code, supplied.message);
		const publication = validatePublication(supplied);
		if (isPublicationError(publication)) return new VerificationError(publication.code, publication.message);

		const expectedBody = this.#render.render(publication);
		const malformed = validateGeneratedBody(expectedBody, publication);
		if (malformed !== undefined) return new VerificationError(malformed.code, malformed.message);

		if (input.expectedHead === undefined && publication.review === undefined) {
			return new VerificationError(
				PUBLICATION_CODE.inputInvalid,
				"verification requires review.headSha in the publication input or an expected head",
				{ reason: VERIFICATION_REASON.expectedHeadRequired },
			);
		}
		if (input.expectedHead !== undefined && !HEAD_SHA_PATTERN.test(input.expectedHead)) {
			return new VerificationError(
				PUBLICATION_CODE.inputInvalid,
				"expected head SHA must contain 7 to 64 hexadecimal characters",
			);
		}

		const capture = this.#readCapture.readCapture();
		if (capture instanceof VerificationError) return capture;

		if (!Number.isInteger(capture.number) || capture.number < 1) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted pull request number must be a positive integer",
			);
		}
		if (!HEAD_SHA_PATTERN.test(capture.headRefOid)) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted headRefOid must contain 7 to 64 hexadecimal characters",
			);
		}
		if (capture.baseRefName.trim() === "" || capture.headRefName.trim() === "") {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted capture must carry non-empty baseRefName and headRefName",
			);
		}
		if (capture.state !== "OPEN") {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted pull request state must be OPEN",
			);
		}

		if (
			input.expectedPrNumber !== undefined &&
			publication.review?.prNumber !== undefined &&
			input.expectedPrNumber !== publication.review.prNumber
		) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"expected pull request number differs from review.prNumber in the publication input",
				{ reason: VERIFICATION_REASON.expectedPrConflict },
			);
		}
		const targetPr = input.expectedPrNumber ?? publication.review?.prNumber;
		if (targetPr !== undefined && capture.number !== targetPr) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted pull request number differs from the intended publication",
			);
		}

		if (input.expectedHead !== undefined && !matchesHeadSha(capture.headRefOid, input.expectedHead)) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted headRefOid differs from the expected head",
			);
		}
		if (publication.review !== undefined && !matchesHeadSha(capture.headRefOid, publication.review.headSha)) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted headRefOid differs from review.headSha in the publication input",
			);
		}
		if (
			publication.review !== undefined &&
			capture.baseRefName !== normalizeBaseBranch(publication.review.baseRef)
		) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted baseRefName differs from review.baseRef in the publication input",
			);
		}
		if (capture.title !== publication.title) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted title differs from the publication input",
			);
		}
		if (capture.body !== expectedBody) {
			return new VerificationError(
				VERIFICATION_CODE.readbackDiverged,
				"persisted body differs from the intended publication",
			);
		}

		const policy = this.#readPolicy.readPolicy(input.policyPath);
		if (policy instanceof PolicyValidationError) return new VerificationError(policy.code, policy.message);
		const invalidPolicy = validatePolicy(policy);
		if (invalidPolicy !== undefined) return new VerificationError(invalidPolicy.code, invalidPolicy.message);

		const matches = scanArtifacts(
			[
				{ surface: ARTIFACT_SURFACE.prTitle, source: `PR #${capture.number} title`, content: capture.title },
				{ surface: ARTIFACT_SURFACE.prBody, source: `PR #${capture.number} body`, content: capture.body },
			],
			policy,
		);
		if (matches.length > 0) {
			return new VerificationError(
				VERIFICATION_CODE.attributionDetected,
				"persisted pull request carries an attribution match",
				{
					prNumber: capture.number,
					headSha: capture.headRefOid,
					matches,
				},
			);
		}

		return {
			prNumber: capture.number,
			headSha: capture.headRefOid,
			baseRefName: capture.baseRefName,
			title: capture.title,
			matches: [],
		};
	}
}
