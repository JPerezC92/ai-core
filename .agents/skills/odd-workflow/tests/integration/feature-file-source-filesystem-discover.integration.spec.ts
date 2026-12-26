import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FilesystemFeatureFileSource } from "#scripts/feature_file_validation/infrastructure/filesystem.ts";
import { makeFeatureFile } from "#tests/support/feature-file-fixtures.ts";

const temporaryDirectories: string[] = [];

function makeDirectory(): string {
	const directory = mkdtempSync(join(tmpdir(), "odd-workflow-feature-file-source-"));
	temporaryDirectories.push(directory);
	return directory;
}

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

describe("FilesystemFeatureFileSource.discover", () => {
	it("discovers only the Markdown files in a directory", () => {
		const directory = makeDirectory();
		writeFileSync(join(directory, "a.md"), makeFeatureFile(), "utf8");
		writeFileSync(join(directory, "b.md"), makeFeatureFile(), "utf8");
		writeFileSync(join(directory, "notes.txt"), "not a feature document", "utf8");
		writeFileSync(join(directory, "notes.md.bak"), "not a feature document", "utf8");

		const discovered = new FilesystemFeatureFileSource().discover(directory);

		expect([...discovered].sort()).toEqual([join(directory, "a.md"), join(directory, "b.md")]);
	});

	it("does not descend into subdirectories", () => {
		const directory = makeDirectory();
		writeFileSync(join(directory, "a.md"), makeFeatureFile(), "utf8");
		const nested = join(directory, "nested");
		mkdirSync(nested);
		writeFileSync(join(nested, "inner.md"), makeFeatureFile(), "utf8");

		const discovered = new FilesystemFeatureFileSource().discover(directory);

		expect([...discovered]).toEqual([join(directory, "a.md")]);
	});

	it("treats a non-directory target as a single reference", () => {
		const directory = makeDirectory();
		const file = join(directory, "a.md");
		writeFileSync(file, makeFeatureFile(), "utf8");

		expect(new FilesystemFeatureFileSource().discover(file)).toEqual([file]);
	});

	it("treats a missing target as a single reference", () => {
		const directory = makeDirectory();
		const missing = join(directory, "absent.md");

		expect(new FilesystemFeatureFileSource().discover(missing)).toEqual([missing]);
	});

	it("normalizes the discovered references", () => {
		const directory = makeDirectory();
		const file = join(directory, "a.md");
		writeFileSync(file, makeFeatureFile(), "utf8");

		expect(new FilesystemFeatureFileSource().discover(`${file}${sep}`)).toEqual([file]);
		expect(new FilesystemFeatureFileSource().discover(`${directory}${sep}${sep}a.md`)).toEqual([file]);
	});

	// Source: the audit finding that any stat failure was reported as "not a directory".
	it.skipIf(process.platform === "win32")("surfaces a stat failure other than absence", () => {
		const loop = join(makeDirectory(), "loop");
		symlinkSync(loop, loop);

		expect(() => new FilesystemFeatureFileSource().discover(loop)).toThrow(/ELOOP/u);
	});
});
