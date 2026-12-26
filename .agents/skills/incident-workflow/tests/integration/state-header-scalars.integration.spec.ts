import { describe, expect, it } from "vitest";

import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import { parseStateHeader, parseTicketRecord } from "#scripts/incident_workflow_pkg/infrastructure/records.ts";
import { makeStateDocument, makeTicketDocument } from "#tests/support/incident-validator-fixtures.ts";

const SOURCE = "analysis/state.md";

/** The parsed record the header parser returns: a value, or the error it reports. */
function parsed(document: string): ParsedRecord<AnalysisHeader> {
	return parseStateHeader(document, SOURCE);
}

/** The Phase value of a header that parses; a header that does not parse has no Phase. */
function phaseOf(document: string): string {
	const record = parsed(document);
	if ("error" in record) throw new Error(`unexpected header error: ${record.error}`);
	return record.value.Phase;
}

describe("analysis header scalars", () => {
	it("renders string, number, boolean and null header values as before", () => {
		expect(parsed(makeStateDocument('Phase: "synthesize"'))).toEqual({
			value: {
				Phase: "synthesize",
				SLA_due: "2099-01-01T00:00",
				Updated: "2000-01-01T00:00",
				Hypotheses_outstanding: "0/3",
				Query_budget: "0/6",
				Identification_verdict: "no_match",
				Same_query_reruns: "0/2",
			},
		});
		expect(phaseOf(makeStateDocument('Phase: "synthesize"'))).toBe("synthesize");
		expect(phaseOf(makeStateDocument("Phase: 3"))).toBe("3");
		expect(phaseOf(makeStateDocument("Phase: true"))).toBe("True");
		expect(phaseOf(makeStateDocument("Phase: null"))).toBe("None");
	});

	it("rejects a mapping in a scalar header field and names the field", () => {
		const document = makeStateDocument(["Phase:", "  nested: value"]);
		expect(parsed(document)).toEqual({
			error: `Field 'Phase' in ${SOURCE} must be a scalar value, found a mapping`,
		});
	});

	it("rejects a list in a scalar header field and names the field", () => {
		const document = makeStateDocument(["Phase:", "  - a", "  - b"]);
		expect(parsed(document)).toEqual({
			error: `Field 'Phase' in ${SOURCE} must be a scalar value, found a list`,
		});
	});

	it("names a non-plain object instead of calling it a mapping", () => {
		// This skill parses frontmatter with the YAML 1.1 schema, which resolves a full ISO
		// timestamp or a bare date into a Date. It is not a mapping, and the message must say
		// what actually arrived. The documented `YYYY-MM-DDTHH:MM` form stays a string.
		const document = makeStateDocument('Phase: "synthesize"', "SLA-due: 2099-01-01T00:00:00Z");
		expect(parsed(document)).toEqual({
			error: `Field 'SLA-due' in ${SOURCE} must be a scalar value, found a Date value`,
		});
	});

	it("keeps accepting a list where the ticket contract declares one", () => {
		const ticket = makeTicketDocument(["S-01", "S-02"]);
		expect(parseTicketRecord(ticket, "ticket.md")).toEqual({
			value: {
				symptom_ids: ["S-01", "S-02"],
				known_problem_ids: [],
				identification_verdict: "pending",
			},
		});
	});
});
