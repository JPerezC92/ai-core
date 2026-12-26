import { describe, expect, it } from "vitest";

import { ValidatePreClose } from "#scripts/incident_workflow_pkg/application/validate_pre_close.ts";
import type { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import { makeHeader, makeProblem, makeSnapshot, makeTicketRecord } from "#tests/support/incident-validator-fixtures.ts";

const FIXED_CLOCK = () => new Date("2026-01-01T00:00:00Z");

function preClose(verdict: string, citedProblemIds: string[], register: readonly Problem[] = []) {
	const ticket = { value: makeTicketRecord({ known_problem_ids: citedProblemIds, identification_verdict: verdict }) };
	return new ValidatePreClose(FIXED_CLOCK).execute(makeSnapshot(), ticket, { value: makeHeader() }, register)
		.violations;
}

describe("pre-close identification verdicts", () => {
	it("accepts a pending verdict", () => {
		expect(preClose("pending", [])).toEqual([]);
	});

	it("accepts no_match against an empty register", () => {
		expect(preClose("no_match", [])).toEqual([]);
	});

	it("rejects no_match that cites a problem", () => {
		expect(preClose("no_match", ["P-001"], [makeProblem()])).toEqual([
			"VERDICT-2: no_match must not cite a P-NNN (cited: ['P-001'])",
		]);
	});

	it("rejects exact or structural without a citation", () => {
		expect(preClose("exact", [], [makeProblem()])).toEqual(["VERDICT-3: exact requires a cited incident P-NNN"]);
		expect(preClose("structural", [], [makeProblem()])).toEqual([
			"VERDICT-3: structural requires a cited incident P-NNN",
		]);
	});

	it("rejects a cited id absent from the register", () => {
		expect(preClose("structural", ["P-999"], [makeProblem()])).toEqual([
			"VERDICT-4: cited P-999 is not an incident P-NNN row",
		]);
	});

	it("rejects exact citing more than one problem", () => {
		const register = [makeProblem(), makeProblem({ id: "P-002" })];
		expect(preClose("exact", ["P-001", "P-002"], register)).toContain(
			"VERDICT-5: exact requires exactly one cited P-NNN (cited: ['P-001', 'P-002'])",
		);
	});

	it("rejects exact citing a candidate row", () => {
		const register = [makeProblem({ lifecycle: "candidate" })];
		expect(preClose("exact", ["P-001"], register)).toContain(
			"VERDICT-6: exact requires an active P-NNN (P-001 is candidate)",
		);
	});

	it("rejects exact citing a row without allow_exact", () => {
		const register = [makeProblem({ allowExact: "no" })];
		expect(preClose("exact", ["P-001"], register)).toContain(
			"VERDICT-7: exact requires allow_exact=yes (P-001 is no)",
		);
	});

	it("rejects structural citing a resolved row", () => {
		const register = [makeProblem({ lifecycle: "resolved" })];
		expect(preClose("structural", ["P-001"], register)).toContain(
			"VERDICT-8: structural requires candidate|active|mitigated (P-001 is resolved)",
		);
	});

	it("rejects structural citing more than one problem", () => {
		const register = [makeProblem(), makeProblem({ id: "P-002" })];
		expect(preClose("structural", ["P-001", "P-002"], register)).toContain(
			"VERDICT-9: structural requires exactly one cited P-NNN (cited: ['P-001', 'P-002'])",
		);
	});

	it("accepts a well-formed exact verdict", () => {
		expect(preClose("exact", ["P-001"], [makeProblem()])).toEqual([]);
	});
});
