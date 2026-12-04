/**
 * Unit: the blocked run's report.
 *
 * The report is the only write a blocked run performs, so it must state the
 * outcome, every collision with its path and reason, what did not happen, and
 * leave the decision to the project without prescribing a reconciliation.
 */

import { describe, expect, test } from "vitest";

import { renderCollisionReport } from "#domain/synchronization/collision-report.ts";

describe("the collision report", () => {
	test("states the blocked outcome and names the destination", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report).toContain("# Synchronization blocked — ownership collisions");
		expect(report).toContain("Destination: /project");
		expect(report).toContain("**Outcome: blocked.**");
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

	test("confirms that nothing was created, modified or deleted and that the inventory was untouched", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report).toContain("No distributed file was created, updated or deleted.");
		expect(report).toContain("No project-owned file was modified.");
		expect(report).toContain("The managed-path inventory was not written.");
	});

	test("leaves the decision to the project and prescribes no agent, Git history or reconciliation phase", () => {
		const report = renderCollisionReport({ destination: "/project", collisions: [] });

		expect(report).toContain("## What you decide");
		expect(report.toLowerCase()).not.toContain("reconciliation");
		expect(report.toLowerCase()).not.toContain("git ");
		expect(report.toLowerCase()).not.toContain("agent");
	});
});
