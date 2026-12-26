import { describe, expect, it } from "vitest";

import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import { decodePersistedCapture } from "#scripts/pr_verification/infrastructure/adapters/pr_capture.ts";
import { makeSingleStageCapture } from "#tests/support/verification-fixtures.ts";

describe("persisted capture adapter decoding", () => {
	it("decodes a valid seven-field capture and ignores extra GitHub metadata fields", () => {
		const expected = makeSingleStageCapture(undefined, 42);
		const rawPayload = {
			...expected,
			url: "https://example.invalid/org/repo/pull/42",
			files: [{ path: "README.md" }],
		};

		const decoded = decodePersistedCapture(rawPayload);

		expect(decoded).toEqual(expected);
	});

	it("rejects non-object payloads, missing required fields and wrongly typed fields", () => {
		const valid = makeSingleStageCapture(undefined, 42);
		const malformedPayloads: ReadonlyArray<{ readonly label: string; readonly value: unknown }> = [
			{ label: "non-object string", value: "not an object" },
			{ label: "null", value: null },
			{ label: "missing title", value: { ...valid, title: undefined } },
			{ label: "missing body", value: { ...valid, body: undefined } },
			{ label: "string number", value: { ...valid, number: "42" } },
			{ label: "boolean state", value: { ...valid, state: true } },
		];

		for (const item of malformedPayloads) {
			const result = decodePersistedCapture(item.value);
			expect(result, item.label).toBeInstanceOf(VerificationError);
			expect(result, item.label).toMatchObject({ code: "READBACK_DIVERGED" });
		}
	});
});
