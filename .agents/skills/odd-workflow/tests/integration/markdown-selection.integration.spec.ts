import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FilesystemFeatureFileSource } from "#scripts/feature_file_validation/infrastructure/filesystem.ts";
import { FilesystemFeatureSource } from "#scripts/feature_validation/infrastructure/filesystem.ts";
import { FilesystemRetirementSource } from "#scripts/retirement_check/infrastructure/filesystem.ts";
import { makeFeatureFile } from "#tests/support/feature-file-fixtures.ts";
import { makeFeature } from "#tests/support/feature-fixtures.ts";
import { makeTaskRecord } from "#tests/support/retirement-fixtures.ts";

const temporaryDirectories: string[] = [];

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

// Source: the review finding that the retirement check read `notes.MD` on Linux while both validators skipped it.
describe("Markdown selection shared by the three checks", () => {
	it.each([
		{ check: "feature validation", source: new FilesystemFeatureSource(), document: makeFeature() },
		{ check: "feature-file validation", source: new FilesystemFeatureFileSource(), document: makeFeatureFile() },
		{ check: "retirement", source: new FilesystemRetirementSource(), document: makeTaskRecord() },
	])("$check selects a Markdown name in any letter case", ({ source, document }) => {
		const directory = mkdtempSync(join(tmpdir(), "odd-workflow-markdown-selection-"));
		temporaryDirectories.push(directory);
		for (const name of ["lower.md", "mixed.Md", "upper.MD", "backup.MD.bak"]) {
			writeFileSync(join(directory, name), document, "utf8");
		}

		expect([...source.discover(directory)].sort()).toEqual([
			join(directory, "lower.md"),
			join(directory, "mixed.Md"),
			join(directory, "upper.MD"),
		]);
	});
});
