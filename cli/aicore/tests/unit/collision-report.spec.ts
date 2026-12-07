/**
 * Unit: the adoption report for a long collision list.
 *
 * The report carries the full list and what each answer does. It is readable
 * without knowing where the distribution came from and prescribes no repair.
 */

import { describe, expect, test } from "vitest";

import { renderCollisionReport } from "#domain/synchronization/collision-report.ts";

describe("the adoption report", () => {
	test("states the pending decision and names the destination", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report).toContain("# Synchronization — existing files at Core paths");
		expect(report).toContain("Destination: /project");
		expect(report).toContain("**Outcome: awaiting your decision.**");
	});

	test("lists every collision with its exact path and reason", () => {
		const report = renderCollisionReport({
			destination: "/project",
			collisions: [
				{ path: "AGENTS.md", reason: "the path exists and is not recorded as Core-owned" },
				{ path: "docs/debt.md", reason: "the path exists and is not recorded as Core-owned" },
			],
		});

		expect(report).toContain("- `AGENTS.md` — the path exists and is not recorded as Core-owned");
		expect(report).toContain("- `docs/debt.md` — the path exists and is not recorded as Core-owned");
	});

	test("states what confirming and declining each do", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report).toContain("Each file above is replaced by the Core's version.");
		expect(report).toContain("No distributed file is created, updated or deleted.");
		expect(report).toContain("The managed-path inventory is not written.");
	});

	test("prescribes no agent, Git history or repair procedure", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report.toLowerCase()).not.toContain("reconciliation");
		expect(report.toLowerCase()).not.toContain("git ");
		expect(report.toLowerCase()).not.toContain("agent");
	});
});
