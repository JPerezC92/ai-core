import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { PolicyValidationError } from "#scripts/attribution_scan/domain/records.ts";
import { validatePolicy } from "#scripts/attribution_scan/domain/validation.ts";
import {
	decodePolicy,
	readAttributionPolicy,
} from "#scripts/attribution_scan/infrastructure/adapters/policy_document.ts";
import { InputOutputFailure } from "#scripts/pr_content/infrastructure/filesystem.ts";
import { makeAttributionPolicy } from "#tests/support/verification-fixtures.ts";

const BUNDLED_POLICY_PATH = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../../references/_attribution-patterns.json",
);
const temporaryDirectories: string[] = [];

function makeDirectory(): string {
	const directory = mkdtempSync(join(tmpdir(), "git-pr-policy-adapter-"));
	temporaryDirectories.push(directory);
	return directory;
}

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

describe("attribution policy document adapter", () => {
	it("reads and decodes a valid policy file from disk and validates the bundled skill policy", () => {
		const root = makeDirectory();
		const policyPath = join(root, "policy.json");
		const expected = makeAttributionPolicy();
		writeFileSync(policyPath, JSON.stringify(expected, null, 2), "utf8");

		expect(readAttributionPolicy(policyPath)).toEqual(expected);

		const bundled = readAttributionPolicy(BUNDLED_POLICY_PATH);
		expect(bundled instanceof PolicyValidationError).toBe(false);
		if (bundled instanceof PolicyValidationError) return;
		expect(validatePolicy(bundled)).toBeUndefined();
		expect(bundled.self_excluded_file).toBe(".agents/skills/git-pr/references/_attribution-patterns.json");
	});

	it("rejects malformed policy structures with field-specific PolicyValidationError messages", () => {
		const base = makeAttributionPolicy();
		const malformedCases: ReadonlyArray<{ readonly value: unknown; readonly message: string }> = [
			{ value: "not-an-object", message: "policy must be a JSON object" },
			{ value: { ...base, schema: "1" }, message: "policy schema must be 1" },
			{
				value: { ...base, self_excluded_file: 42 },
				message: "policy self_excluded_file must be a non-empty string",
			},
			{
				value: { ...base, markers: "Co-authored-by:" },
				message: "policy markers must be a non-empty string list",
			},
			{ value: { ...base, identities: [123] }, message: "policy identities must be a non-empty string list" },
		];

		for (const item of malformedCases) {
			const result = decodePolicy(item.value);
			expect(result).toBeInstanceOf(PolicyValidationError);
			expect(result).toMatchObject({ code: "POLICY_INVALID", message: item.message });
		}
	});

	it("throws InputOutputFailure when reading invalid JSON, invalid UTF-8 or a missing policy file", () => {
		const root = makeDirectory();
		const badJsonPath = join(root, "bad.json");
		writeFileSync(badJsonPath, "{ invalid json", "utf8");
		expect(() => readAttributionPolicy(badJsonPath)).toThrow(InputOutputFailure);

		const badEncodingPath = join(root, "utf16.json");
		writeFileSync(badEncodingPath, Buffer.from([0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]));
		expect(() => readAttributionPolicy(badEncodingPath)).toThrow(InputOutputFailure);

		expect(() => readAttributionPolicy(join(root, "missing.json"))).toThrow(InputOutputFailure);
	});
});
