/**
 * Unit: a broken diagnostic register blocks pre-close and close-out.
 *
 * Source: the independent architecture review, which found this gate in the
 * command handler (C12).
 */

import { describe, expect, it } from "vitest";
import { mock } from "vitest-mock-extended";

import { CheckCloseOut } from "#scripts/incident_workflow_pkg/application/check_close_out.ts";
import { CheckDiagnosticRegisters } from "#scripts/incident_workflow_pkg/application/check_diagnostic_registers.ts";
import { CheckPreClose } from "#scripts/incident_workflow_pkg/application/check_pre_close.ts";
import { ReadTicketSet } from "#scripts/incident_workflow_pkg/application/read_ticket_set.ts";
import { ValidateCloseOut } from "#scripts/incident_workflow_pkg/application/validate_close_out.ts";
import { ValidateDiagnosticKnowledge } from "#scripts/incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import { ValidatePreClose } from "#scripts/incident_workflow_pkg/application/validate_pre_close.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import {
	EMPTY_LOCAL_SYMPTOMS,
	makeCitingTicket,
	makeHeader,
	makeStepContents,
	makeTicketFiles,
	makeTicketRecord,
	REGISTER_PATHS,
	TICKET_DIR,
} from "#tests/support/incident-validator-fixtures.ts";

const MISSING_REGISTER = "KNOWLEDGE-1: local symptom register missing: incidents/diagnostics/symptoms.md";
const DURABLE_SET = {
	"ticket_42.md": makeCitingTicket(),
	"screenshots/response-1/01_source_entity.png": "",
	"validations/evidence.txt": "",
};
const WORKING_SET = {
	...DURABLE_SET,
	"response-draft.md": "",
	...Object.fromEntries(Object.entries(makeStepContents()).map(([name, text]) => [`analysis/${name}`, text])),
};

/** Both checks over one ticket folder, whose destination may lack its symptom register. */
function makeChecks(contents: Record<string, string>, symptomRegister: "present" | "missing") {
	const files = mock<IncidentFiles>();
	files.isFile.mockImplementation(
		(path) => path === REGISTER_PATHS.localSymptomsPath && symptomRegister === "present",
	);
	files.readText.mockReturnValue(EMPTY_LOCAL_SYMPTOMS);
	files.loadProblemRows.mockReturnValue([]);
	files.loadProblemRegister.mockReturnValue([]);
	const records = mock<IncidentRecords>();
	records.parseTicketRecord.mockReturnValue({ value: makeTicketRecord() });
	records.parseStateHeader.mockReturnValue({ value: makeHeader() });
	const readTicketSet = new ReadTicketSet(makeTicketFiles(contents));
	const checkRegisters = new CheckDiagnosticRegisters(files, new ValidateDiagnosticKnowledge());
	const clock = () => new Date("2026-01-01T00:00:00Z");
	return {
		preClose: () =>
			new CheckPreClose(readTicketSet, checkRegisters, files, records, new ValidatePreClose(clock)).execute(
				TICKET_DIR,
				REGISTER_PATHS,
			),
		closeOut: () =>
			new CheckCloseOut(readTicketSet, checkRegisters, files, records, new ValidateCloseOut()).execute(
				TICKET_DIR,
				REGISTER_PATHS,
			),
	};
}

describe("diagnostic register gate", () => {
	it("passes a complete set whose registers are sound", () => {
		expect(makeChecks(WORKING_SET, "present").preClose()).toEqual({
			violations: [],
			warnings: [],
			ticketFileName: "ticket_42.md",
		});
		expect(makeChecks(DURABLE_SET, "present").closeOut()).toEqual({
			outcome: { kind: "checked", violations: [], warnings: [] },
			ticketFileName: "ticket_42.md",
		});
	});

	it("blocks a complete working set before close", () => {
		expect(makeChecks(WORKING_SET, "missing").preClose().violations).toEqual([MISSING_REGISTER]);
	});

	it("blocks a complete durable set at close-out", () => {
		expect(makeChecks(DURABLE_SET, "missing").closeOut().outcome).toEqual({
			kind: "checked",
			violations: [MISSING_REGISTER],
			warnings: [],
		});
	});

	it("reports the register ahead of what the ticket set breaks", () => {
		const draftLeft = { ...DURABLE_SET, "response-draft.md": "" };
		const { "response-draft.md": _draft, ...draftMissing } = WORKING_SET;

		expect(makeChecks(draftMissing, "missing").preClose().violations).toEqual([
			MISSING_REGISTER,
			"PRE-CLOSE-3: response-draft.md not found",
		]);
		expect(makeChecks(draftLeft, "missing").closeOut().outcome).toMatchObject({
			violations: [MISSING_REGISTER, "CLOSE-2: response-draft.md remains after close"],
		});
	});

	it("skips a close-out without a ticket record whatever the registers hold", () => {
		expect(makeChecks({}, "missing").closeOut().outcome).toMatchObject({ kind: "skipped", code: "CLOSE-0" });
	});
});
