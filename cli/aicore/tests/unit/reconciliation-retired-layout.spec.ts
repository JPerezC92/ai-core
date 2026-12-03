/**
 * Unit: the structural retirement evidence one managed file carries.
 *
 * One behavioral concern — what a destination file's own layout says about a
 * cleanup it still owes. The evidence is structural and narrow: content above
 * the core begin marker a document may not carry, a root document's title when
 * it is not exactly one H1 above the core region, and retired frontmatter keys
 * on a root or agent document. It is never proof that the content is obsolete,
 * so the reader reports only what the destination owner must review, and never
 * reports a version field of an ordinary managed document.
 */

import { describe, expect, test } from "vitest";

import { managedDocumentKind, retiredLayoutOf, retiredLayoutReason } from "#domain/synchronization/reconciliation.ts";

/** A marked destination document, with an optional preamble and project region. */
function marked(preCore = "", project = "owned\n", after = "", frontmatter = ""): string {
	return (
		frontmatter +
		preCore +
		"<!-- core:begin -->\ncore body\n<!-- core:end -->\n" +
		after +
		`\n<!-- project:begin -->\n${project}<!-- project:end -->\n`
	);
}

describe("document role", () => {
	test("the clearance role decides the root document, and the path decides an agent definition", () => {
		expect(managedDocumentKind("AGENTS.md", "root")).toBe("root");
		expect(managedDocumentKind(".opencode/agents/reviewer.md", null)).toBe("agent");
		expect(managedDocumentKind(".aicore/core/knowledge/agent-rules.md", null)).toBe("document");
		expect(managedDocumentKind(".opencode/agents/reviewer.md", "root")).toBe("root");
	});
});

describe("retired layout evidence for an ordinary managed document", () => {
	test("a current managed file owes no cleanup", () => {
		expect(retiredLayoutOf("shared.md", marked())).toBeNull();
	});

	test("content above the core begin marker is reported as a pre-core body", () => {
		const evidence = retiredLayoutOf("shared.md", marked("# Old title\n\n> **Local version:** 1.0.0\n\n"));

		expect(evidence).toEqual({ destination: "shared.md", preCoreBody: true, title: null, retiredKeys: [] });
		expect(retiredLayoutReason(evidence!)).toBe("content above the core begin marker other than a single title");
	});

	test("destination-owned project content alone owes no cleanup", () => {
		expect(retiredLayoutOf("shared.md", marked("", "this project's own rules\n"))).toBeNull();
	});

	test("a markerless file owes no cleanup here: enrollment moves its whole body", () => {
		expect(retiredLayoutOf("shared.md", "this project's prior body\n")).toBeNull();
	});

	test("a title is not special outside the root role, so the same line is reported", () => {
		expect(retiredLayoutOf("shared.md", marked("# Shared title\n\n"))).toEqual({
			destination: "shared.md",
			preCoreBody: true,
			title: null,
			retiredKeys: [],
		});
	});

	test("retired key names outside a root or agent document are unrelated metadata", () => {
		const content = marked("", "", "", "---\nversion: 2.0.0\nlocal-version: 2.0.0\n---\n");

		expect(retiredLayoutOf("shared.md", content)).toBeNull();
		expect(retiredLayoutOf(".agents/skills/example/SKILL.md", content)).toBeNull();
	});
});

describe("retired layout evidence for the root document", () => {
	test("exactly one title above the core region owes no cleanup", () => {
		expect(retiredLayoutOf("AGENTS.md", marked("# Cipher — Project\n\n"), "root")).toBeNull();
	});

	test("a missing title is reported", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked(), "root");

		expect(evidence).toEqual({ destination: "AGENTS.md", preCoreBody: false, title: "missing", retiredKeys: [] });
		expect(retiredLayoutReason(evidence!)).toBe("no document title above the core begin marker");
	});

	test("a title inside the project region is reported as misplaced", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("", "# Cipher — Project\n"), "root");

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: "misplaced",
			retiredKeys: [],
		});
		expect(retiredLayoutReason(evidence!)).toBe(
			"the document title is inside the project region, not above the core begin marker",
		);
	});

	test("a second title inside the project region is reported as a duplicate", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("# Cipher — Project\n\n", "# Cipher — Project\n"), "root");

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: "duplicate",
			retiredKeys: [],
		});
	});

	test("a Setext level-one title is reported as non-canonical content, never accepted", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("Cipher — Project\n================\n\n"), "root");

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: true,
			title: null,
			retiredKeys: [],
		});
	});

	test("a Setext level-one heading inside the project region is a duplicate", () => {
		const evidence = retiredLayoutOf(
			"AGENTS.md",
			marked("# Cipher — Project\n\n", "Cipher — Project\n================\n"),
			"root",
		);

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: "duplicate",
			retiredKeys: [],
		});
	});

	test("a Setext heading inside the project region with no title above is misplaced", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("", "Cipher — Project\n================\n"), "root");

		expect(evidence?.title).toBe("misplaced");
	});

	test("a Setext heading inside a fenced example is never counted", () => {
		const content = marked("# Cipher — Project\n\n", "```md\nExample\n=======\n```\n");

		expect(retiredLayoutOf("AGENTS.md", content, "root")).toBeNull();
	});

	test("two titles above the core region are reported as pre-core content", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("# One\n\n# Two\n\n"), "root");

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: true,
			title: null,
			retiredKeys: [],
		});
	});

	test("two titles inside the project region with none above are a duplicate", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("", "# One\n\n# Two\n"), "root");

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: "duplicate",
			retiredKeys: [],
		});
	});

	test("a retired version marker beside a valid title is detected and named", () => {
		const evidence = retiredLayoutOf(
			"AGENTS.md",
			marked("# Cipher — Project\n\n> **Local version:** 1.0.0\n\n"),
			"root",
		);

		expect(evidence).toEqual({
			destination: "AGENTS.md",
			preCoreBody: true,
			title: null,
			retiredKeys: [],
		});
		expect(retiredLayoutReason(evidence!)).toBe("content above the core begin marker other than a single title");
	});

	test("a heading inside a fenced example is never counted as the title", () => {
		const preCore = "# Cipher — Project\n\n```md\n# Example\n```\n\n";
		const evidence = retiredLayoutOf("AGENTS.md", marked(preCore), "root");

		// The fence is content above the marker, but it is not a second title.
		expect(evidence?.preCoreBody).toBe(true);
		expect(evidence?.title).toBeNull();
	});

	test("a fenced title alone does not satisfy the title requirement", () => {
		const evidence = retiredLayoutOf("AGENTS.md", marked("```md\n# Example\n```\n\n"), "root");

		expect(evidence?.title).toBe("missing");
	});

	test("title evidence is withheld while the managed region is stale, and nothing else is", () => {
		const misplaced = marked("", "# Cipher — Project\n");
		expect(retiredLayoutOf("AGENTS.md", misplaced, "root", false)).toBeNull();

		const withKey = marked("", "# Cipher — Project\n", "", "---\nversion: 1.0.0\n---\n");
		expect(retiredLayoutOf("AGENTS.md", withKey, "root", false)).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: null,
			retiredKeys: ["version"],
		});
	});

	test("a root document can owe pre-core content and a retired key at once", () => {
		const content = marked(
			"# Cipher — Project\n\n> **Local version:** 1.0.0\n\n",
			"",
			"",
			"---\nversion: 1.0.0\n---\n",
		);

		expect(retiredLayoutOf("AGENTS.md", content, "root")).toEqual({
			destination: "AGENTS.md",
			preCoreBody: true,
			title: null,
			retiredKeys: ["version"],
		});
	});

	test("retired root frontmatter keys are reported, and unrelated keys survive", () => {
		const content = marked("# Cipher — Project\n\n", "", "", "---\ntitle: kept\nversion: 1.0.0\n---\n");

		expect(retiredLayoutOf("AGENTS.md", content, "root")).toEqual({
			destination: "AGENTS.md",
			preCoreBody: false,
			title: null,
			retiredKeys: ["version"],
		});
		expect(
			retiredLayoutOf("AGENTS.md", marked("# Cipher — Project\n\n", "", "", "---\ntitle: kept\n---\n"), "root"),
		).toBeNull();
	});
});

describe("retired layout evidence for an agent definition", () => {
	test("retired keys are reported in authored order", () => {
		const content = marked("", "", "", "---\nversion: 1.0.0\ndescription: kept\nlocal-version: 2.0.0\n---\n");

		const evidence = retiredLayoutOf(".opencode/agents/reviewer.md", content, "agent");

		expect(evidence).toEqual({
			destination: ".opencode/agents/reviewer.md",
			preCoreBody: false,
			title: null,
			retiredKeys: ["version", "local-version"],
		});
		expect(retiredLayoutReason(evidence!)).toBe("retired frontmatter keys: version, local-version");
	});

	test("the agent H1 inside the core region stays the agent convention", () => {
		const content =
			"---\ntitle: reviewer\nmodel: opencode/example\n---\n" +
			"<!-- core:begin -->\n# Reviewer\n\n## Mandatory core\n<!-- core:end -->\n";

		expect(retiredLayoutOf(".opencode/agents/reviewer.md", content, "agent")).toBeNull();
	});

	test("an agent file that owes both kinds of cleanup reports both, and the core region stays untouched", () => {
		const content = marked("# Old title\n\n", "", "", "---\nversion: 1.0.0\n---\n");

		const evidence = retiredLayoutOf(".opencode/agents/reviewer.md", content, "agent");

		expect(evidence).toEqual({
			destination: ".opencode/agents/reviewer.md",
			preCoreBody: true,
			title: null,
			retiredKeys: ["version"],
		});
		expect(retiredLayoutReason(evidence!)).toBe(
			"content above the core begin marker other than a single title; retired frontmatter keys: version",
		);
	});
});
