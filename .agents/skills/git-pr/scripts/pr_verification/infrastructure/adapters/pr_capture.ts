/** Decode a live persisted GitHub pull-request capture into its required typed fields. */

import { z } from "zod";

import { VERIFICATION_CODE, VerificationError } from "#scripts/pr_verification/domain/records.ts";
import type { PersistedCapture } from "#scripts/pr_verification/domain/records.ts";

/**
 * Shape of a `gh pr view --json number,headRefOid,baseRefName,headRefName,state,title,body` payload.
 *
 * Extra metadata fields returned by `gh` (such as `url` or `files`) are ignored without failing
 * decoding, while every required field must carry its expected primitive type.
 */
const persistedCaptureSchema = z.object({
	number: z.number(),
	headRefOid: z.string(),
	baseRefName: z.string(),
	headRefName: z.string(),
	state: z.string(),
	title: z.string(),
	body: z.string(),
});

/** Decode one supplied persisted capture into typed data or a business rejection. */
export function decodePersistedCapture(value: unknown): PersistedCapture | VerificationError {
	const parsed = persistedCaptureSchema.safeParse(value);
	if (!parsed.success) {
		return new VerificationError(
			VERIFICATION_CODE.readbackDiverged,
			"persisted capture must be an object with number, headRefOid, baseRefName, headRefName, state, title and body",
		);
	}
	return parsed.data;
}
