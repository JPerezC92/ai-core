/**
 * Unit: which cited paths are usable, missing or unsafe.
 *
 * Source: the independent architecture review, which found this rule in the
 * filesystem adapter (C3, C4).
 */

import { describe, expect, it } from "vitest";

import { ReadTicketSet } from "#scripts/incident_workflow_pkg/application/read_ticket_set.ts";
import type { CitationLocation } from "#scripts/incident_workflow_pkg/domain/citations.ts";
import { makeCitingTicket, makeTicketFiles, TICKET_DIR } from "#tests/support/incident-validator-fixtures.ts";

const IMAGE = "screenshots/response-1/01_source_entity.png";
const GONE = "screenshots/response-1/gone.png";
const LINK = "screenshots/response-1/link.png";

function classify(ticket: string, locations: Record<string, CitationLocation> = {}) {
	const files = makeTicketFiles({ "ticket_42.md": ticket, [IMAGE]: "" }, locations);
	const { citedPaths, unsafeTicketPaths, missingTicketPaths, missingImagePaths } = new ReadTicketSet(files).execute(
		TICKET_DIR,
	);
	return {
		files,
		cited: citedPaths,
		unsafe: unsafeTicketPaths,
		missing: missingTicketPaths,
		unusable: missingImagePaths,
	};
}

describe("citation classification", () => {
	it("accepts a cited file inside the ticket folder", () => {
		expect(classify(makeCitingTicket(IMAGE))).toMatchObject({
			cited: [IMAGE],
			unsafe: [],
			missing: [],
			unusable: [],
		});
	});

	it("reports a cited path that is not a file as missing", () => {
		expect(classify(makeCitingTicket(GONE))).toMatchObject({ unsafe: [], missing: [GONE], unusable: [GONE] });
	});

	it("reports a citation that leaves the ticket folder as unsafe", () => {
		for (const citation of ["..", "../outside.png"]) {
			expect(classify(makeCitingTicket(citation))).toMatchObject({
				unsafe: [citation],
				missing: [],
				unusable: [citation],
			});
		}
	});

	it("judges a link by where it leads", () => {
		const leaving: CitationLocation = { kind: "relative", fromTicket: "../outside.png" };
		const staying: CitationLocation = { kind: "relative", fromTicket: IMAGE };

		expect(classify(makeCitingTicket(LINK), { [LINK]: leaving }).unsafe).toEqual([LINK]);
		expect(classify(makeCitingTicket(LINK), { [LINK]: staying }).unusable).toEqual([]);
	});

	it("reports an absolute path and a path on another drive as unsafe", () => {
		const absolute = "/srv/tickets/image.png";
		const locations: Record<string, CitationLocation> = {
			[absolute]: { kind: "absolute" },
			[LINK]: { kind: "relative", fromTicket: null },
		};

		expect(classify(makeCitingTicket(absolute, LINK), locations)).toMatchObject({
			unsafe: [absolute, LINK],
			missing: [],
		});
	});

	it("does not take a name that starts with two dots for the parent folder", () => {
		expect(classify(makeCitingTicket("..image.png"))).toMatchObject({ unsafe: [], missing: ["..image.png"] });
	});

	it("never looks up a file outside the ticket folder", () => {
		const { files } = classify(makeCitingTicket("../outside.png"));

		expect(files.isFile).not.toHaveBeenCalledWith(TICKET_DIR, "../outside.png");
	});

	it("keeps unusable citations in the order the ticket cites them", () => {
		expect(classify(makeCitingTicket(GONE, IMAGE, "../outside.png")).unusable).toEqual([GONE, "../outside.png"]);
	});

	it("reads a path inside backticks and ignores a commented one", () => {
		const ticket = `${makeCitingTicket(`\`${IMAGE}\``)}<!--\n- **path:** ../outside.png\n-->\n`;

		expect(classify(ticket)).toMatchObject({ cited: [IMAGE], unusable: [] });
	});
});
