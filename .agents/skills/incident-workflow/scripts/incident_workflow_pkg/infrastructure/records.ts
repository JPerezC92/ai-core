import { VERDICT } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import { InputError } from "#scripts/incident_workflow_pkg/domain/errors.ts";
import { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { ProblemError, ProblemFields } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { ProblemRow } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { TicketIdentification } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import { parseSymptomReferences } from "#scripts/incident_workflow_pkg/domain/symptom-id.ts";
import { loadFrontMatter } from "./frontmatter.ts";

/**
 * Name what actually arrived, so a writer can act on it. The YAML 1.1 schema this skill parses
 * with turns an unquoted timestamp into a `Date`, which is neither a mapping nor a scalar and must
 * not be reported as one.
 */
function describeKind(value: unknown): string {
	if (Array.isArray(value)) return "a list";
	if (typeof value !== "object") return `a value of type ${typeof value}`;
	const prototype = Object.getPrototypeOf(value) as { constructor?: { name?: string } } | null;
	if (prototype === null || prototype === Object.prototype) return "a mapping";
	const name = prototype.constructor?.name;
	return name === undefined ? "a non-scalar object" : `a ${name} value`;
}

function scalarText(value: unknown, field: string, source: string): string {
	if (value === null) return "None";
	if (typeof value === "boolean") return value ? "True" : "False";
	if (typeof value === "string") return value;
	if (typeof value === "number" || typeof value === "bigint") return String(value);
	throw new InputError(`Field '${field}' in ${source} must be a scalar value, found ${describeKind(value)}`);
}

function stringList(value: unknown, field: string, source: string): string[] {
	if (value === null || value === undefined) return [];
	if (Array.isArray(value))
		return value
			.map((item) => scalarText(item, field, source))
			.map((item) => item.trim())
			.filter(Boolean);
	const text = scalarText(value, field, source).trim();
	if (!text || text === "[]") return [];
	return text
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);
}

export function parseStateHeader(content: string, source: string): ParsedRecord<AnalysisHeader> {
	try {
		const data = loadFrontMatter(content, source);
		const fields = [
			"Phase",
			"SLA-due",
			"Updated",
			"Hypotheses-outstanding",
			"Query-budget",
			"identification_verdict",
			"Same-query-reruns",
		];
		const missing = fields.filter((field) => !Object.hasOwn(data, field)).sort();
		if (missing.length)
			throw new InputError(
				`Missing header fields in ${source}: [${missing.map((field) => `'${field}'`).join(", ")}]`,
			);
		return {
			value: {
				Phase: scalarText(data.Phase, "Phase", source),
				SLA_due: scalarText(data["SLA-due"], "SLA-due", source),
				...(Object.hasOwn(data, "SLA-start")
					? { SLA_start: scalarText(data["SLA-start"], "SLA-start", source) }
					: {}),
				...(Object.hasOwn(data, "SLA-basis")
					? { SLA_basis: scalarText(data["SLA-basis"], "SLA-basis", source) }
					: {}),
				Updated: scalarText(data.Updated, "Updated", source),
				Hypotheses_outstanding: scalarText(data["Hypotheses-outstanding"], "Hypotheses-outstanding", source),
				Query_budget: scalarText(data["Query-budget"], "Query-budget", source),
				Identification_verdict: scalarText(data.identification_verdict, "identification_verdict", source),
				Same_query_reruns: scalarText(data["Same-query-reruns"], "Same-query-reruns", source),
			},
		};
	} catch (error) {
		if (error instanceof InputError) return { error: error.message };
		throw error;
	}
}

export function parseTicketRecord(content: string, source: string): ParsedRecord<TicketIdentification> {
	try {
		const data = loadFrontMatter(content, source);
		return {
			value: {
				symptom_ids: stringList(data.symptom_ids, "symptom_ids", source),
				known_problem_ids: stringList(data.known_problem_ids, "known_problem_ids", source),
				identification_verdict: scalarText(
					Object.hasOwn(data, "identification_verdict") ? data.identification_verdict : VERDICT.pending,
					"identification_verdict",
					source,
				).trim(),
			},
		};
	} catch (error) {
		if (error instanceof InputError) return { error: error.message };
		throw error;
	}
}

/** Width of a register row, in the column order the problem register model declares. */
const PROBLEM_COLUMNS = 14;

/** The cells of every line that declares a problem row, identified by its `P-NNN` cell. */
function declaredProblemCells(content: string): string[][] {
	return content
		.split(/\r\n|\n|\r/)
		.map((line) => line.trim())
		.filter((line) => line.startsWith("|"))
		.map((line) =>
			line
				.replace(/^\|+|\|+$/g, "")
				.split("|")
				.map((cell) => cell.trim()),
		)
		.filter((cells) => /^P-\d+$/.test(cells[0] ?? ""));
}

function buildProblem(cells: readonly string[]): Problem | ProblemError {
	if (cells.length !== PROBLEM_COLUMNS) {
		return { code: "invalid_column_count", message: `${cells.length} columns, expected ${PROBLEM_COLUMNS}` };
	}
	const [id, , team, symptom, , , , , , , , lifecycle, allowExact, status] = cells;
	const fields: ProblemFields = {
		id: id!,
		team: team!,
		symptom: symptom!,
		lifecycle: lifecycle!,
		allowExact: allowExact!,
		status: status!,
	};
	return Problem.create(fields);
}

export function parseProblemRegister(content: string): Problem[] {
	return declaredProblemCells(content)
		.map(buildProblem)
		.filter((result) => result instanceof Problem);
}

/**
 * Read every declared problem row, including the ones the matcher leaves out.
 *
 * A row that fails an invariant is still a row the register declares, so the
 * diagnostic-knowledge check reports it instead of losing it to a filter.
 */
export function readProblemRows(content: string): ProblemRow[] {
	return declaredProblemCells(content).map((cells) => {
		const row = { id: cells[0]!, symptom: cells[3] ?? "" };
		const result = buildProblem(cells);
		// An invalid symptom token is already reported, with the token, by the knowledge check.
		if (result instanceof Problem || parseSymptomReferences(row.symptom).invalid.length > 0) return row;
		return { ...row, defect: `${result.code}: ${result.message}` };
	});
}
