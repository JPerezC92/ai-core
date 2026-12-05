/**
 * Unit: asking before retiring managed files.
 *
 * The list shown is exactly the paths the run would delete, the question is
 * asked once, and a declined answer stops the run without deleting anything.
 */

import { describe, expect, test } from "vitest";

import { ConfirmRetirements } from "#application/synchronization/confirm-retirements.ts";

/** Build the operation over a confirmer that records what it was asked. */
function build(answer: boolean) {
	const asked: (readonly string[])[] = [];
	const operation = new ConfirmRetirements({
		confirmer: {
			confirm: async (paths) => {
				asked.push(paths);
				return answer;
			},
		},
	});
	return { operation, asked };
}

describe("confirming retirements", () => {
	test("a run with nothing to retire proceeds without asking", async () => {
		const { operation, asked } = build(false);

		expect(await operation.execute([])).toEqual({ kind: "proceed" });
		expect(asked).toEqual([]);
	});

	test("an accepted answer proceeds", async () => {
		const { operation, asked } = build(true);

		expect(await operation.execute(["AGENTS.md"])).toEqual({ kind: "proceed" });
		expect(asked).toEqual([["AGENTS.md"]]);
	});

	test("a declined answer names the whole list and stops the run", async () => {
		const { operation, asked } = build(false);

		expect(await operation.execute(["AGENTS.md", "knowledge/debt.md"])).toEqual({
			kind: "declined",
			paths: ["AGENTS.md", "knowledge/debt.md"],
		});
		expect(asked).toEqual([["AGENTS.md", "knowledge/debt.md"]]);
	});

	test("the question carries a copy, so a later mutation of the caller's list cannot change what was asked", async () => {
		const asked: (readonly string[])[] = [];
		const operation = new ConfirmRetirements({
			confirmer: {
				confirm: async (paths) => {
					asked.push(paths);
					return true;
				},
			},
		});
		const retiring = ["a.md"];

		await operation.execute(retiring);
		retiring.push("b.md");

		expect(asked[0]).toEqual(["a.md"]);
	});
});
