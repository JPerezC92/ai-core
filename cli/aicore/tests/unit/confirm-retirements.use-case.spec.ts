/**
 * Unit: asking before retiring managed files.
 *
 * The list shown is exactly the paths the run would delete, the question is
 * asked once, and a declined answer stops the run without deleting anything.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import { mock } from "vitest-mock-extended";

import { ConfirmRetirements } from "#application/synchronization/confirm-retirements.ts";
import type { RetirementConfirmer } from "#domain/ports/retirement-confirmer.ts";

/** Build the operation over a confirmer that answers one way. */
function build(answer: boolean) {
	const confirmer = mock<RetirementConfirmer>();
	confirmer.confirm.mockResolvedValue(answer);
	return { operation: new ConfirmRetirements({ confirmer }), confirmer };
}

describe("confirming retirements", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("a run with nothing to retire proceeds without asking", async () => {
		const { operation, confirmer } = build(false);

		expect(await operation.execute([])).toEqual({ kind: "proceed" });
		expect(confirmer.confirm).not.toHaveBeenCalled();
	});

	test("an accepted answer proceeds", async () => {
		const { operation, confirmer } = build(true);

		expect(await operation.execute(["AGENTS.md"])).toEqual({ kind: "proceed" });
		expect(confirmer.confirm.mock.calls).toEqual([[["AGENTS.md"]]]);
	});

	test("a declined answer names the whole list and stops the run", async () => {
		const { operation, confirmer } = build(false);

		expect(await operation.execute(["AGENTS.md", "knowledge/debt.md"])).toEqual({
			kind: "declined",
			paths: ["AGENTS.md", "knowledge/debt.md"],
		});
		expect(confirmer.confirm.mock.calls).toEqual([[["AGENTS.md", "knowledge/debt.md"]]]);
	});

	test("the question carries a copy, so a later mutation of the caller's list cannot change what was asked", async () => {
		const { operation, confirmer } = build(true);
		const retiring = ["a.md"];

		await operation.execute(retiring);
		retiring.push("b.md");

		expect(confirmer.confirm.mock.calls[0]?.[0]).toEqual(["a.md"]);
	});
});
