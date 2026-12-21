import { describe, expect, it } from "vitest";

import { declaredDebtIds } from "#scripts/pr_content/domain/debt.ts";

describe("declared debt entries", () => {
	it("reads only entry declarations and ignores allocation counters and prose mentions", () => {
		const register = [
			"# Accepted debt register",
			"",
			"**ID to use for the next new debt:** `DEBT-066`. This is an allocation counter, not an open debt.",
			"",
			"## DEBT-001 — heading entry",
			"- **DEBT-002** — list entry",
			"| DEBT-003 | table entry |",
			"ID: DEBT-004",
			"**DEBT-005** — bare entry",
			"",
			"Historical notes mention DEBT-066 and DEBT-004 in prose.",
		].join("\n");

		expect([...declaredDebtIds(register)]).toEqual(["DEBT-001", "DEBT-002", "DEBT-003", "DEBT-004", "DEBT-005"]);
	});
});
