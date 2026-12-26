import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { isDomainError } from "#scripts/markdown_text_pkg/domain/models.ts";
import { PolicyLoader } from "#scripts/markdown_text_pkg/infrastructure/filesystem.ts";
import { makePolicyDocument, writeMarkdown, writePolicy } from "#tests/support/markdown-text-fixtures.ts";

const roots: string[] = [];

function temporaryRoot(): string {
	const root = mkdtempSync(join(tmpdir(), "markdown-text-policy-loader-"));
	roots.push(root);
	return root;
}

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("policy loading", () => {
	it("loads a valid policy", () => {
		const root = temporaryRoot();
		const loaded = new PolicyLoader().load(writePolicy(root));
		expect(isDomainError(loaded) ? loaded.message : loaded.id).toBe("fixture-policy");
	});

	it("reports a missing policy path", () => {
		const root = temporaryRoot();
		const loaded = new PolicyLoader().load(join(root, "absent.json"));
		expect(isDomainError(loaded) ? loaded.message : "").toContain("missing policy path:");
	});

	it("rejects duplicate top-level JSON keys", () => {
		const root = temporaryRoot();
		const path = writeMarkdown(root, "policy.json", '{"version": 1, "version": 2}');
		const loaded = new PolicyLoader().load(path);
		expect(isDomainError(loaded) ? loaded.message : "").toBe("invalid policy JSON: duplicate key version");
	});

	it("rejects a repeated key in a nested JSON object", () => {
		const root = temporaryRoot();
		const document = JSON.stringify(makePolicyDocument()).replace(
			'"encoding":"utf-8"',
			'"encoding":"utf-8","encoding":"utf-8"',
		);
		const path = writeMarkdown(root, "policy.json", document);
		const loaded = new PolicyLoader().load(path);
		expect(isDomainError(loaded) ? loaded.message : "").toBe("invalid policy JSON: duplicate key encoding");
	});

	it("accepts duplicate-looking text inside strings and identical keys in separate sibling objects", () => {
		const root = temporaryRoot();
		const policy = makePolicyDocument({
			rules: [
				{
					id: "rule-a",
					severity: "error",
					class: "invisible",
					rationale: 'quote \\"version\\": 1 and "id": "rule-a"',
					codepoints: [{ cp: 0x200b, hex: "U+200B" }],
				},
				{
					id: "rule-b",
					severity: "warning",
					class: "invisible",
					rationale: 'mentions "id": "rule-b"',
					codepoints: [{ cp: 0x200c, hex: "U+200C" }],
				},
			],
		});
		const path = writePolicy(root, policy);
		const loaded = new PolicyLoader().load(path);
		expect(isDomainError(loaded) ? loaded.message : loaded.id).toBe("fixture-policy");
	});

	it("rejects a JSON root that is not an object", () => {
		const root = temporaryRoot();
		const path = writeMarkdown(root, "policy.json", "[]");
		const loaded = new PolicyLoader().load(path);
		expect(isDomainError(loaded) ? loaded.message : "").toBe("policy JSON root must be an object");
	});

	// Bug: the document's own `code` and `message` text was returned as the diagnostic.
	it("reports its own diagnostic for a policy holding code and message strings", () => {
		const root = temporaryRoot();
		const path = writePolicy(root, makePolicyDocument({ code: "E100", message: "from the document" }));
		expect(new PolicyLoader().load(path)).toEqual({
			code: "policy",
			message: "policy root: unknown code, message",
		});
	});

	it("rejects invalid JSON", () => {
		const root = temporaryRoot();
		const path = writeMarkdown(root, "policy.json", "{");
		const loaded = new PolicyLoader().load(path);
		expect(isDomainError(loaded) ? loaded.message : "").toContain("invalid policy JSON:");
	});
});
