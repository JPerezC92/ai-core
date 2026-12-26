import { describe, expect, it } from "vitest";

import { findingsFor, makeFeatureWithLog } from "#tests/support/feature-fixtures.ts";

/** A record created on the date the column-zero fence contract took effect. */
const CONTRACT_DATE = "2026-11-25";
const UNCLOSED = "unclosed Markdown code fence";
const CONTRACT = "fence delimiter must start at column 0";

/** The findings for a record whose Log opens with one genuine entry followed by the given lines. */
function findingsForLog(lines: readonly string[], created?: string): readonly string[] {
	const log = ["- L1 — a", ...lines];
	return findingsFor(makeFeatureWithLog(created === undefined ? { log } : { log, created }));
}

/** The 1-based document line of the first Log line a case supplies, read off the built record. */
function firstSuppliedLine(): number {
	return (
		makeFeatureWithLog({ log: ["- L1 — a", "SUPPLIED"] })
			.split("\n")
			.indexOf("SUPPLIED") + 1
	);
}

/** The unclosed-fence finding for an opener at the given offset within the supplied lines. */
function unclosed(offset: number, length: number, character: "backtick" | "tilde"): string {
	const line = firstSuppliedLine() + offset;
	return `${UNCLOSED} opened at line ${line} with ${length} ${character} character(s); add the closing fence`;
}

describe("ValidateFeatures.execute fence delimiters", () => {
	it.each([
		["a backtick block", ["```text", "inside", "```"]],
		["a tilde block", ["~~~text", "inside", "~~~"]],
		["a closer as long as its opener", ["````text", "inside", "````"]],
		["a longer opener around shorter runs", ["`````", "````", "```", "`````"]],
		["a backtick run whose info string carries a backtick", ["``` `x` "]],
	])("pairs or ignores %s", (_description, lines) => {
		expect(findingsForLog(lines)).toStrictEqual([]);
	});

	it.each([
		["a backtick delimiter that is never closed", ["```text", "inside"], unclosed(0, 3, "backtick")],
		["a tilde delimiter that is never closed", ["~~~text", "- L2 — swallowed"], unclosed(0, 3, "tilde")],
		["a shorter closer", ["````text", "inside", "```"], unclosed(0, 4, "backtick")],
		["a closer of another character", ["```text", "inside", "~~~"], unclosed(0, 3, "backtick")],
		["a closer followed by other text", ["````", "root = true", "```»"], unclosed(0, 4, "backtick")],
		["a shorter run inside a longer block", ["`````", "````", "```"], unclosed(0, 5, "backtick")],
		[
			"a second opener after a closed block",
			["```", "code", "```", "  trailing  ", "```"],
			unclosed(4, 3, "backtick"),
		],
	])("reports %s at its own line", (_description, lines, finding) => {
		expect(findingsForLog(lines)).toContain(finding);
	});
});

describe("ValidateFeatures.execute opaque fenced content", () => {
	it.each([
		[
			"embedded delimiters, headings, Log entries and comments",
			[
				"````markdown",
				"```",
				"## Log",
				"- L2 — Close: quoted",
				"<!--",
				"    indented code with ``` inside",
				"````",
			],
		],
		[
			"delimiter-shaped content with a container prefix",
			["````markdown", "> ````", "- L2 — kept", "    ```", "````", "- L3 — a"],
		],
	])("reads %s as content", (_description, lines) => {
		expect(findingsForLog(lines, CONTRACT_DATE)).toStrictEqual([]);
	});

	it.each([
		["list-item", ["- ```markdown", "- L2 — Close: quoted", "- ```", "- L3 — a"]],
		["indented", ["1. Add this permission:", "", "     ```json", "     <DATE>", "     ```", "- L2 — b"]],
	])("keeps a legacy %s delimiter opaque so a historical quotation stays unread", (_description, lines) => {
		expect(findingsForLog(lines)).toStrictEqual([]);
	});
});

describe("ValidateFeatures.execute misplaced fence delimiters", () => {
	it.each(["  ```text", "     ```", "> ```", "  > ```", "- ```markdown", "1. ```json"])("reports %j", (line) => {
		expect(findingsForLog([line], CONTRACT_DATE)).toContain(`${CONTRACT}: ${line.trim()}`);
	});

	it.each([
		["```text", "```"],
		["~~~~", "~~~~"],
		["the fence is ``` inline"],
		["- L2 — a ``` b"],
		["- ```text``` is how you write it"],
	])("does not report %j", (...lines) => {
		expect(findingsForLog(lines, CONTRACT_DATE)).toStrictEqual([]);
	});
});
