/**
 * Unit: the structural retirement evidence one managed file carries.
 *
 * One behavioral concern — what a destination file's own layout says about a
 * cleanup it still owes. The evidence is structural and narrow: content above the
 * core begin marker, and retired frontmatter keys on an agent definition. It is
 * never proof that the content is obsolete, so the reader reports only what the
 * destination owner must review, and never reports a version field of a file
 * that is not an agent definition.
 */

import { describe, expect, test } from "vitest";

import { retiredLayoutOf, retiredLayoutReason } from "#domain/synchronization/reconciliation.ts";

/** A destination file with content above its core begin marker. */
function withPreCoreBody(preCore: string, project = "owned\n"): string {
	return (
		preCore +
		"<!-- core:begin -->\ncore body\n<!-- core:end -->\n\n" +
		`<!-- project:begin -->\n${project}<!-- project:end -->\n`
	);
}

describe("retired layout evidence", () => {
	test("a current managed file owes no cleanup", () => {
		expect(retiredLayoutOf("AGENTS.md", withPreCoreBody(""))).toBeNull();
	});

	test("content above the core begin marker is reported as a pre-core body", () => {
		const evidence = retiredLayoutOf("AGENTS.md", withPreCoreBody("# Old title\n\n> **Local version:** 1.0.0\n\n"));

		expect(evidence).toEqual({ destination: "AGENTS.md", preCoreBody: true, retiredKeys: [] });
		expect(retiredLayoutReason(evidence!)).toBe("content above the core begin marker");
	});

	test("destination-owned project content alone owes no cleanup", () => {
		expect(retiredLayoutOf("AGENTS.md", withPreCoreBody("", "this project's own rules\n"))).toBeNull();
	});

	test("a markerless file owes no cleanup here: enrollment moves its whole body", () => {
		expect(retiredLayoutOf("AGENTS.md", "this project's prior body\n")).toBeNull();
	});

	test("retired keys are reported only on an agent definition, in authored order", () => {
		const content =
			"---\nversion: 1.0.0\ndescription: kept\nlocal-version: 2.0.0\n---\n" +
			"<!-- core:begin -->\ncore body\n<!-- core:end -->\n";

		const evidence = retiredLayoutOf(".opencode/agents/reviewer.md", content);

		expect(evidence).toEqual({
			destination: ".opencode/agents/reviewer.md",
			preCoreBody: false,
			retiredKeys: ["version", "local-version"],
		});
		expect(retiredLayoutReason(evidence!)).toBe("retired frontmatter keys: version, local-version");
	});

	test("retired key names outside an agent definition are unrelated metadata, never evidence", () => {
		const content =
			"---\nversion: 2.0.0\nlocal-version: 2.0.0\n---\n<!-- core:begin -->\ncore body\n<!-- core:end -->\n";

		expect(retiredLayoutOf("AGENTS.md", content)).toBeNull();
		expect(retiredLayoutOf(".agents/skills/example/SKILL.md", content)).toBeNull();
	});

	test("unrelated frontmatter keys survive and are never reported", () => {
		const content =
			"---\ntitle: reviewer\nmodel: opencode/example\n---\n<!-- core:begin -->\ncore body\n<!-- core:end -->\n";

		expect(retiredLayoutOf(".opencode/agents/reviewer.md", content)).toBeNull();
	});

	test("a file that owes both kinds of cleanup reports both, and the core region stays untouched", () => {
		const content =
			"---\nversion: 1.0.0\n---\n# Old title\n\n" +
			"<!-- core:begin -->\ncore body\n<!-- core:end -->\n\n" +
			"<!-- project:begin -->\nowned\n<!-- project:end -->\n";

		const evidence = retiredLayoutOf(".opencode/agents/reviewer.md", content);

		expect(evidence).toEqual({
			destination: ".opencode/agents/reviewer.md",
			preCoreBody: true,
			retiredKeys: ["version"],
		});
		expect(retiredLayoutReason(evidence!)).toBe(
			"content above the core begin marker; retired frontmatter keys: version",
		);
	});
});
