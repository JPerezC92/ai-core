import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { TicketFilesystem } from "#scripts/incident_workflow_pkg/infrastructure/ticket_filesystem.ts";
import { createIncidentFixture } from "#tests/support/incident-validator-fixtures.ts";

const roots: string[] = [];
const IMAGE = "screenshots/response-1/01_source_entity.png";

function temporaryRoot(): string {
	const root = mkdtempSync(join(tmpdir(), "incident-safety-test-"));
	roots.push(root);
	return root;
}

afterEach(() => {
	for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("ticket folder adapter", () => {
	it("lists and reads the regular files of a ticket folder", () => {
		const { ticket } = createIncidentFixture(temporaryRoot());
		const files = new TicketFilesystem();

		expect(files.listEntries(ticket, "analysis").sort()).toEqual([
			"01-identify.md",
			"02-investigate.md",
			"03-synthesize.md",
			"state.md",
		]);
		expect(files.listEntries(ticket, "")).toContain("ticket_999999.md");
		expect(files.isFile(ticket, "response-draft.md")).toBe(true);
		expect(files.readText(ticket, "response-draft.md")).toBe("fixture");
	});

	it("does not take a directory for a file", () => {
		const { ticket } = createIncidentFixture(temporaryRoot());
		const files = new TicketFilesystem();

		expect(files.isFile(ticket, "validations")).toBe(false);
		expect(files.isDirectory(ticket, "validations")).toBe(true);
	});

	it("tolerates an absent ticket directory", () => {
		const ticket = join(temporaryRoot(), "missing");
		const files = new TicketFilesystem();

		expect(files.listEntries(ticket, "")).toEqual([]);
		expect(files.listFilesUnder(ticket, "downloads")).toEqual([]);
		expect(files.isFile(ticket, "ticket_999999.md")).toBe(false);
	});

	it("lists files at any depth by their route from the ticket folder", () => {
		const { ticket } = createIncidentFixture(temporaryRoot());
		mkdirSync(join(ticket, "downloads", "mail"), { recursive: true });
		writeFileSync(join(ticket, "downloads", "report.csv"), "fixture");
		writeFileSync(join(ticket, "downloads", "mail", "image.png"), "fixture");

		expect(new TicketFilesystem().listFilesUnder(ticket, "downloads").sort()).toEqual([
			"downloads/mail/image.png",
			"downloads/report.csv",
		]);
	});

	it("locates a citation by its route from the ticket folder", () => {
		const { ticket } = createIncidentFixture(temporaryRoot());
		const files = new TicketFilesystem();
		const located = [IMAGE, "screenshots/gone/../gone.png", "../outside.png"].map((citation) =>
			files.locateCitation(ticket, citation),
		);

		expect(located).toEqual([
			{ kind: "relative", fromTicket: IMAGE },
			{ kind: "relative", fromTicket: "screenshots/gone.png" },
			{ kind: "relative", fromTicket: "../outside.png" },
		]);
		expect(files.locateCitation(ticket, join(ticket, IMAGE))).toEqual({ kind: "absolute" });
	});

	it("follows a linked folder before it steps out of it", () => {
		const { root, ticket } = createIncidentFixture(temporaryRoot());
		mkdirSync(join(root, "shared", "images"), { recursive: true });
		// A junction needs no elevated rights on Windows; other platforms ignore the type.
		symlinkSync(join(root, "shared", "images"), join(ticket, "linked"), "junction");
		const files = new TicketFilesystem();

		expect(files.locateCitation(ticket, "linked/a.png")).toEqual({
			kind: "relative",
			fromTicket: "../shared/images/a.png",
		});
		expect(files.locateCitation(ticket, "linked/../a.png")).toEqual({
			kind: "relative",
			fromTicket: "../shared/a.png",
		});
	});
});
