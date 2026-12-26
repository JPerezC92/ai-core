import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import type { Publication, PublicationError } from "#scripts/pr_content/domain/records.ts";
import { readPublicationInput, writeArtifactAtomically } from "#scripts/pr_content/infrastructure/filesystem.ts";
import { InputOutputFailure, readText } from "#scripts/text_input.ts";
import {
	makeCreationDocument,
	makeReviewDocument,
	makeReviewInput,
	makeSingleStageDocument,
} from "#tests/support/publication-fixtures.ts";

const roots: string[] = [];

function root(): string {
	const path = mkdtempSync(join(tmpdir(), "git-pr-filesystem-test-"));
	roots.push(path);
	return path;
}

function readDocument(value: unknown): Publication | PublicationError {
	const source = join(root(), "pr-publication.json");
	writeFileSync(source, typeof value === "string" ? value : JSON.stringify(value));
	return readPublicationInput(source);
}

function thrownBy(action: () => void): InputOutputFailure {
	try {
		action();
	} catch (error) {
		expect(error).toBeInstanceOf(InputOutputFailure);
		return error as InputOutputFailure;
	}
	throw new Error("expected the adapter to throw");
}

afterEach(() => {
	for (const path of roots.splice(0)) rmSync(path, { recursive: true, force: true });
});

describe("reading the supplied publication input", () => {
	it("maps a review document with prNumber into typed records", () => {
		const source = join(root(), "pr-publication.json");
		writeFileSync(source, makeReviewInput());

		const result = readPublicationInput(source);

		expect("code" in result).toBe(false);
		if ("code" in result) return;
		expect(result.title).toBe("feat(review): prepare publication");
		expect(result.review?.prNumber).toBe(12);
		expect(result.review?.verdict?.kind).toBe("PASS");
		expect(result.testPlan[0]?.evidence?.executor).toBe("Cipher");
		expect(result.testPlan[1]?.decision?.actor).toBe("author");
	});

	it("maps a single-stage document without review.prNumber into typed records", () => {
		const mapped = readDocument(makeSingleStageDocument());

		expect("code" in mapped).toBe(false);
		if ("code" in mapped) return;
		expect(mapped.review).toBeDefined();
		expect(mapped.review?.prNumber).toBeUndefined();
		expect(mapped.testPlan[0]?.status).toBe("PASSED");
	});

	it("maps a creation-stage document into typed records", () => {
		const mapped = readDocument(makeCreationDocument());

		expect("code" in mapped).toBe(false);
		if ("code" in mapped) return;
		expect(mapped.title).toBe("feat(review): prepare publication");
		expect(mapped.testPlan).toHaveLength(2);
		expect(mapped.testPlan[0]?.status).toBe("PENDING");
		expect(mapped.review).toBeUndefined();
	});

	it("refuses an input that is not decodable JSON", () => {
		const source = join(root(), "pr-publication.json");
		writeFileSync(source, "not json");

		expect(readPublicationInput(source)).toMatchObject({ code: "INPUT_INVALID" });
	});

	it("refuses unknown fields at every level", () => {
		const creation = makeCreationDocument();
		const review = makeReviewDocument();
		const documents: unknown[] = [
			{ ...creation, extra: true },
			{ ...creation, testPlan: [{ ...creation.testPlan[0]!, extra: true }, creation.testPlan[1]!] },
			{ ...creation, beforeAfter: { ...creation.beforeAfter, extra: true } },
			{ ...creation, risk: { level: "low", summary: "Bounded.", extra: true } },
			{ ...creation, breakingChanges: { description: "a", migration: "b", extra: true } },
			{ ...review, review: { ...review.review, extra: true } },
			{
				...review,
				review: {
					...review.review,
					findings: [
						{
							id: "F1",
							summary: "Issue",
							severity: "BLOCK",
							status: "OPEN",
							evidence: "e",
							resolution: "r",
							extra: true,
						},
					],
				},
			},
		];

		for (const document of documents) expect(readDocument(document)).toMatchObject({ code: "INPUT_INVALID" });
	});

	it("refuses wrong types and unsupported enumerations", () => {
		const creation = makeCreationDocument();
		const documents: unknown[] = [
			"not an object",
			{ ...creation, schemaVersion: 1 },
			{ ...creation, title: 42 },
			{ ...creation, why: "one paragraph" },
			{ ...creation, why: [42] },
			{ ...creation, testPlan: "two items" },
			{ ...creation, testPlan: [{ text: "first", status: "DONE" }, creation.testPlan[1]!] },
			{ ...creation, testPlan: [{ text: "first", status: ["PENDING"] }, creation.testPlan[1]!] },
			{
				...creation,
				review: { prNumber: "12", headSha: "abc1234", baseRef: "main", findings: [], debt: [] },
			},
			{
				...creation,
				review: {
					prNumber: 12,
					headSha: "abc1234",
					baseRef: "main",
					findings: [],
					debt: [],
					verdict: { kind: "MAYBE", basis: "b" },
				},
			},
		];

		for (const document of documents) expect(readDocument(document)).toMatchObject({ code: "INPUT_INVALID" });
	});

	it("refuses malformed evidence and decision shapes", () => {
		const creation = makeCreationDocument();
		const documents: unknown[] = [
			{
				...creation,
				testPlan: [
					{
						text: "first",
						status: "PASSED",
						evidence: { label: "Focused suite", method: "ran it", result: "ok" },
					},
					creation.testPlan[1]!,
				],
			},
			{
				...creation,
				testPlan: [
					{
						text: "first",
						status: "PASSED",
						evidence: {
							label: "Focused suite",
							method: "ran it",
							result: "ok",
							executor: "author",
							extra: true,
						},
					},
					creation.testPlan[1]!,
				],
			},
			{
				...creation,
				testPlan: [
					{ text: "first", status: "NOT_APPLICABLE", decision: { actor: "author" } },
					creation.testPlan[1]!,
				],
			},
			{
				...creation,
				testPlan: [
					{
						text: "first",
						status: "NOT_APPLICABLE",
						decision: {
							actor: "author",
							date: "2026-11-20",
							statement: "reason",
							evidence: "source",
							destination: 7,
						},
					},
					creation.testPlan[1]!,
				],
			},
		];

		for (const document of documents) expect(readDocument(document)).toMatchObject({ code: "INPUT_INVALID" });
	});

	it("throws an InputOutputFailure for a missing input path instead of returning a value", () => {
		const error = thrownBy(() => readPublicationInput(join(root(), "absent.json")));

		expect(error.code).toBe("ENOENT");
	});
});

describe("atomic body writing", () => {
	it("writes the supplied content as exact UTF-8 bytes without leaving temporary files", () => {
		const directory = root();
		const path = join(directory, "pr-body.md");
		const content = "## Why\n\n- one paragraph\n";

		writeArtifactAtomically(path, content);

		expect(readFileSync(path)).toEqual(Buffer.from(content, "utf8"));
		expect(readdirSync(directory)).toEqual(["pr-body.md"]);
	});

	it("overwrites an existing body atomically without leaving sibling temp or receipt files", () => {
		const directory = root();
		const path = join(directory, "pr-body.md");
		writeArtifactAtomically(path, "initial body\n");

		writeArtifactAtomically(path, "updated body\n");

		expect(readFileSync(path, "utf8")).toBe("updated body\n");
		expect(readdirSync(directory)).toEqual(["pr-body.md"]);
	});

	it("throws and creates nothing when the parent directory is missing", () => {
		const directory = root();
		const path = join(directory, "absent", "pr-body.md");

		const error = thrownBy(() => writeArtifactAtomically(path, "content\n"));

		expect(error.code).toBe("ENOENT");
		expect(existsSync(path)).toBe(false);
		expect(readdirSync(directory)).toEqual([]);
	});
});

describe("strict UTF-8 text reading", () => {
	it("preserves exact line endings without translating CRLF", () => {
		const path = join(root(), "capture.json");
		writeFileSync(path, Buffer.from("line1\r\nline2\n", "utf8"));

		expect(readText(path)).toBe("line1\r\nline2\n");
	});

	it("rejects invalid UTF-8 bytes such as UTF-16LE captures", () => {
		const path = join(root(), "utf16.json");
		writeFileSync(path, Buffer.from([0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]));

		const error = thrownBy(() => readText(path));

		expect(error.message).toBe("the encoded data was not valid for encoding utf-8");
	});
});
