/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes symbols and inactive Problem
 * fields that no caller reads. These assertions observe the remaining domain
 * and infrastructure interfaces so the removed surface cannot quietly return.
 */

import { describe, expect, it } from "vitest";

import { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { ProblemFields } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import * as symptomId from "#scripts/incident_workflow_pkg/domain/symptom-id.ts";
import * as records from "#scripts/incident_workflow_pkg/infrastructure/records.ts";
import { makeRegisterRow } from "#tests/support/incident-validator-fixtures.ts";

describe("zero-caller incident-workflow exports", () => {
	it("removed helpers are absent from their modules", () => {
		expect("checkRegisterRows" in records).toBe(false);
		expect("isLocalSymptomId" in symptomId).toBe(false);
		expect("LOCAL_SYMPTOM_ID" in symptomId).toBe(false);
		expect(Object.getOwnPropertyDescriptor(Problem.prototype, "activate")).toBeUndefined();
	});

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
