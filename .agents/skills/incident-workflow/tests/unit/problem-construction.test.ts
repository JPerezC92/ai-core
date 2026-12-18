/**
 * Unit: constructing a Problem from its register-row fields.
 */

import { describe, expect, it } from "vitest";

import { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { ProblemFields } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import { makeRegisterRow } from "#tests/support/incident-validator-fixtures.ts";

describe("Problem construction", () => {
	it("creates a Problem from the fields a register row contributes to matching", () => {
		const row = makeRegisterRow();
		const fields: ProblemFields = {
			id: row.id,
			team: row.team,
			symptom: row.symptom,
			lifecycle: row.lifecycle,
			allowExact: row.allowExact,
			status: row.status,
		};

		const problem = Problem.create(fields);

		expect(problem).toBeInstanceOf(Problem);
		if (!(problem instanceof Problem)) return;
		expect(problem.id).toBe(row.id);
		expect(problem.isIncident).toBe(true);
		expect(problem.isExactMatchEligible).toBe(true);
	});
});
