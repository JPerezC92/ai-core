import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { MarkdownFilesystem } from "#scripts/markdown_text_pkg/infrastructure/filesystem.ts";
import { writeDirectory, writeMarkdown } from "#tests/support/markdown-text-fixtures.ts";

const roots: string[] = [];

function temporaryRoot(): string {
	const root = mkdtempSync(join(tmpdir(), "markdown-text-test-"));
	roots.push(root);
	return root;
}

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("markdown discovery", () => {
	it("finds markdown files and skips excluded and non-markdown entries", () => {
		const root = temporaryRoot();
		writeMarkdown(root, "a.md", "text");
		writeMarkdown(root, "b.MD", "text");
		writeMarkdown(root, "notes.txt", "text");
		writeDirectory(root, "output");
		writeMarkdown(join(root, "output"), "ignored.md", "text");

		const result = new MarkdownFilesystem().discover([root]);

		expect(result.failures).toEqual([]);
		expect(result.targets.map((target) => target.displayPath).sort()).toEqual([
			`${root.replaceAll("\\", "/")}/a.md`,
			`${root.replaceAll("\\", "/")}/b.MD`,
		]);
	});

	it("reports a missing path", () => {
		const root = temporaryRoot();
		const result = new MarkdownFilesystem().discover([join(root, "missing.md")]);
		expect(result.targets).toEqual([]);
		expect(result.failures[0]?.code).toBe("input");
		expect(result.failures[0]?.message).toContain("missing path:");
	});

	it("reports an explicit non-markdown file", () => {
		const root = temporaryRoot();
		const path = writeMarkdown(root, "notes.txt", "text");
		const result = new MarkdownFilesystem().discover([path]);
		expect(result.failures[0]?.message).toContain("not a markdown file:");
	});

	it("does not follow a symlinked root", (context) => {
		const root = temporaryRoot();
		writeMarkdown(root, "a.md", "text");
		const link = join(root, "link.md");
		try {
			symlinkSync(join(root, "a.md"), link);
		} catch (error) {
			// Windows refuses links without the create-symlink right; the case is then
			// reported as skipped, never as passed.
			if ((error as NodeJS.ErrnoException).code !== "EPERM") throw error;
			context.skip("this account cannot create symbolic links");
		}
		const result = new MarkdownFilesystem().discover([link]);
		expect(result.failures[0]?.message).toContain("symlink not followed:");
	});

	it("deduplicates a repeated root", () => {
		const root = temporaryRoot();
		writeMarkdown(root, "a.md", "text");
		const result = new MarkdownFilesystem().discover([root, root]);
		expect(result.targets).toHaveLength(1);
	});
});

describe("editor settings loading", () => {
	// Bug: settings holding `code` and `message` strings were returned as a failure.
	it("reads the declared entries when the settings also hold code and message strings", () => {
		const root = temporaryRoot();
		const entries = { "200b": { level: "none", description: "zero width space" } };
		const settings = { code: "E100", message: "from the document", editor: { ambiguousCharacters: entries } };
		const path = writeMarkdown(root, "settings.json", JSON.stringify(settings));

		const loaded = new MarkdownFilesystem().loadEditorEntries(path, {
			scope: "editor",
			settingKey: "ambiguousCharacters",
			overrides: [],
		});

		expect(loaded).toEqual({ "200b": { level: "none", description: "zero width space" } });
	});
});
