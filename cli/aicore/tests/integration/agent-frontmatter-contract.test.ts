/**
 * Integration: the active agent definitions against the editor's own contract.
 *
 * One behavioral concern — what a distributed agent definition may declare. The
 * roster's files are the shipped examples, so they are checked against the
 * native frontmatter contract rather than a remembered field list: no repository
 * version metadata, no retired V1 field, and no name that disagrees with the file
 * the editor discovers.
 */

import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { frontmatterKeys, splitFrontmatter } from "#domain/synchronization/frontmatter.ts";

/** The checkout's agent directory, from this test file's own location. */
const AGENT_DIRECTORY = fileURLToPath(new URL("../../../../.opencode/agents", import.meta.url));

/** Fields the editor's V1 format carried and the native contract no longer accepts. */
const RETIRED_V1_FIELDS = ["permission", "tools", "temperature", "top_p", "prompt", "disable", "maxSteps"];

/** Every field a definition in this repository must not carry. */
const FORBIDDEN_FIELDS = ["version", "local-version", ...RETIRED_V1_FIELDS];

describe("active agent definitions", () => {
	test("every definition carries no retired field and names itself by its file", async () => {
		const entries = (await readdir(AGENT_DIRECTORY)).filter((entry) => entry.endsWith(".md"));
		expect(entries.length).toBeGreaterThan(0);

		for (const entry of entries) {
			const text = await readFile(join(AGENT_DIRECTORY, entry), "utf8");
			const { frontmatter } = splitFrontmatter(text);
			const keys = frontmatterKeys(frontmatter);

			expect(keys, entry).not.toEqual(expect.arrayContaining(FORBIDDEN_FIELDS));
			expect(keys, entry).toContain("description");
			expect(keys, entry).toContain("mode");
			expect(frontmatter, entry).toMatch(new RegExp(`^name:\\s*${basename(entry, ".md")}\\s*$`, "mu"));
		}
	});
});
