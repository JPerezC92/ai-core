/**
 * Unit: which files of a ticket folder count as its record, analysis and leftovers.
 *
 * Source: the independent architecture review, which found these rules in the
 * filesystem adapter (C3, C4).
 */

import { describe, expect, it } from "vitest";

import { ReadTicketSet } from "#scripts/incident_workflow_pkg/application/read_ticket_set.ts";
import { makeCitingTicket, makeTicketFiles, TICKET_DIR } from "#tests/support/incident-validator-fixtures.ts";

const TICKET = makeCitingTicket();

function read(contents: Record<string, string>) {
	return new ReadTicketSet(makeTicketFiles(contents)).execute(TICKET_DIR);
}

describe("ticket folder files", () => {
	it("reads the one ticket record and ignores its siblings", () => {
		const set = read({
			"ticket_42.md": TICKET,
			"notes.md": "",
			"ticket.md": "",
			"my_ticket_1.md": "",
			"ticket_1.txt": "",
		});

		expect(set.ticketFileNames).toEqual(["ticket_42.md"]);
		expect(set.ticketContent).toBe(TICKET);
	});

	it("ignores a folder named like a ticket record or an analysis document", () => {
		const set = read({ "ticket_42.md/inner.txt": "", "analysis/state.md/inner.txt": "" });

		expect(set.ticketFileNames).toEqual([]);
		expect(set.workingAnalysisFiles).toEqual([]);
		expect(set.analysisContents).toEqual({});
	});

	it("names every ticket record in order and reads none when there are several", () => {
		const set = read({ "ticket_43.md": makeCitingTicket("../outside.png"), "ticket_42.md": TICKET });

		expect(set.ticketFileNames).toEqual(["ticket_42.md", "ticket_43.md"]);
		expect(set.ticketContent).toBeNull();
		expect(set.unsafeTicketPaths).toEqual([]);
	});

	it("lists every analysis document and reads only the required ones", () => {
		const set = read({ "analysis/state.md": "state", "analysis/notes.md": "notes", "analysis/query.sql": "" });

		expect(set.workingAnalysisFiles).toEqual(["notes.md", "state.md"]);
		expect(set.analysisContents).toEqual({ "state.md": "state" });
	});

	it("finds the companions and the downloads left behind", () => {
		const set = read({
			"response-draft.md": "",
			"screenshots/response-1/01_source_entity.png": "",
			"validations/evidence.txt": "",
			"downloads/report.csv": "",
			"downloads/mail/image.png": "",
		});

		expect(set.responseDraftPresent).toBe(true);
		expect(set.screenshotsDirPresent).toBe(true);
		expect(set.validationsDirPresent).toBe(true);
		expect(set.leftoverDownloadFiles).toEqual(["downloads/mail/image.png", "downloads/report.csv"]);
	});

	it("finds nothing in an absent ticket folder", () => {
		expect(read({})).toEqual({
			ticketFileNames: [],
			ticketContent: null,
			citedPaths: [],
			workingAnalysisFiles: [],
			analysisContents: {},
			missingImagePaths: [],
			missingTicketPaths: [],
			unsafeTicketPaths: [],
			responseDraftPresent: false,
			screenshotsDirPresent: false,
			validationsDirPresent: false,
			leftoverDownloadFiles: [],
		});
	});
});
