/** Decode supplied attribution policy documents into typed policy records. */

import { z } from "zod";

import { PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import type { AttributionPolicy } from "#scripts/attribution_scan/domain/records.ts";
import { InputOutputFailure, readText } from "#scripts/pr_content/infrastructure/filesystem.ts";

const policyDocumentSchema = z.object({
	schema: z.number(),
	self_excluded_file: z.string(),
	markers: z.array(z.string()),
	identities: z.array(z.string()),
});

type PolicyDocument = z.infer<typeof policyDocumentSchema>;

/** Report the message a rejected policy document is described with. */
function policyIssueMessage(path: readonly PropertyKey[]): string {
	const [head] = path;
	if (head === "schema") return "policy schema must be 1";
	if (head === "self_excluded_file") return "policy self_excluded_file must be a non-empty string";
	if (head === "markers") return "policy markers must be a non-empty string list";
	if (head === "identities") return "policy identities must be a non-empty string list";
	return "policy must be a JSON object";
}

function toPolicy(document: PolicyDocument): AttributionPolicy {
	return {
		schema: document.schema,
		self_excluded_file: document.self_excluded_file,
		markers: [...document.markers],
		identities: [...document.identities],
	};
}

/** Decode one supplied policy document into typed data or a business rejection. */
export function decodePolicy(value: unknown): AttributionPolicy | PolicyValidationError {
	const parsed = policyDocumentSchema.safeParse(value);
	if (!parsed.success) {
		return new PolicyValidationError(policyIssueMessage(parsed.error.issues[0]?.path ?? []));
	}
	return toPolicy(parsed.data);
}

/** Read and decode one attribution policy file from disk. */
export function readAttributionPolicy(path: string): AttributionPolicy | PolicyValidationError {
	const raw = readText(path);
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch (error) {
		throw new InputOutputFailure(error instanceof Error ? error.message : String(error));
	}
	return decodePolicy(value);
}
