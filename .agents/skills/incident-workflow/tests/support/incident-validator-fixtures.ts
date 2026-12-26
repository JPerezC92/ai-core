import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { mock } from "vitest-mock-extended";

import type { DiagnosticRegisterPaths } from "#scripts/incident_workflow_pkg/application/check_diagnostic_registers.ts";
import { ValidateDiagnosticKnowledge } from "#scripts/incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import type { DiagnosticKnowledgeInput } from "#scripts/incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import type { CitationLocation } from "#scripts/incident_workflow_pkg/domain/citations.ts";
import type { CloseOutSnapshot, ProblemRow, TicketFiles } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { ProblemFields } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { AnalysisHeader } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { TicketIdentification } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import { STEP_FILES } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

/** A fully valid, fully filled state header; override one field per case. */
export function makeHeader(overrides: Partial<AnalysisHeader> = {}): AnalysisHeader {
	return {
		Phase: "synthesize",
		SLA_due: "2099-01-01T00:00Z",
		SLA_start: "2000-01-01T00:00Z",
		SLA_basis: "elapsed",
		Updated: "2000-01-01T00:00",
		Hypotheses_outstanding: "0/3",
		Query_budget: "0/6",
		Identification_verdict: "no_match",
		Same_query_reruns: "0/2",
		...overrides,
	};
}

/** A step file whose four required sections are present and filled. */
export function makeStepContent(): string {
	return [
		"> **Owner:** Investigator",
		"> **Pre:** none",
		"> **Reads:** none",
		"> **Writes:** none",
		"",
		"## Steps",
		"",
		"step",
		"",
		"## Output",
		"",
		"output",
		"",
		"## Gate",
		"",
		"done",
		"",
		"## Abort conditions",
		"",
		"halt",
		"",
	].join("\n");
}

/** A close-out snapshot with every pre-close requirement satisfied. */
export function makeSnapshot(overrides: Partial<CloseOutSnapshot> = {}): CloseOutSnapshot {
	const step = makeStepContent();
	return {
		ticketFileNames: ["ticket_999999.md"],
		ticketContent: "---\nsymptom_ids: []\nknown_problem_ids: []\nidentification_verdict: no_match\n---\n",
		citedPaths: [],
		workingAnalysisFiles: ["01-identify.md", "02-investigate.md", "03-synthesize.md", "state.md"],
		analysisContents: {
			"01-identify.md": step,
			"02-investigate.md": step,
			"03-synthesize.md": step,
			"state.md": "---\n---\n",
		},
		responseDraftPresent: true,
		responseDraftPublicPayload: "",
		userPlacementRequest: null,
		screenshotsDirPresent: true,
		validationsDirPresent: true,
		missingImagePaths: [],
		missingTicketPaths: [],
		unsafeTicketPaths: [],
		leftoverDownloadFiles: [],
		...overrides,
	};
}

/** A durable post-close snapshot: the collapsed set with no working files left. */
export function makeClosedSnapshot(overrides: Partial<CloseOutSnapshot> = {}): CloseOutSnapshot {
	return makeSnapshot({
		workingAnalysisFiles: [],
		analysisContents: {},
		responseDraftPresent: false,
		...overrides,
	});
}

export function createIncidentFixture(root: string, citation = "screenshots/response-1/01_source_entity.png") {
	const ticket = join(root, "ticket");
	const analysis = join(ticket, "analysis");
	mkdirSync(analysis, { recursive: true });
	mkdirSync(join(ticket, "screenshots", "response-1"), { recursive: true });
	mkdirSync(join(ticket, "validations"));
	writeFileSync(join(ticket, "screenshots", "response-1", "01_source_entity.png"), "fixture");
	writeFileSync(join(root, "outside.png"), "fixture");
	writeFileSync(join(ticket, "response-draft.md"), "fixture");
	writeFileSync(
		join(ticket, "ticket_999999.md"),
		[
			"---",
			"symptom_ids: []",
			"known_problem_ids: []",
			"identification_verdict: no_match",
			"---",
			"",
			`- **path:** ${citation}`,
			"",
		].join("\n"),
	);
	writeFileSync(
		join(analysis, "state.md"),
		[
			"---",
			'Phase: "synthesize"',
			'SLA-due: "2099-01-01T00:00Z"',
			'SLA-start: "2000-01-01T00:00Z"',
			'SLA-basis: "elapsed"',
			'Updated: "2000-01-01T00:00"',
			'Hypotheses-outstanding: "0/3"',
			'Query-budget: "0/6"',
			'identification_verdict: "no_match"',
			'Same-query-reruns: "0/2"',
			"---",
			"",
		].join("\n"),
	);
	mkdirSync(join(root, "incidents", "diagnostics"), { recursive: true });
	writeFileSync(
		join(root, "incidents", "diagnostics", "symptoms.md"),
		["| ID | Symptom | Required signals |", "|---|---|---|", ""].join("\n"),
	);
	writeFileSync(
		join(root, "incidents", "diagnostics", "problems.md"),
		[
			"| ID | Date | Team | Symptom | System | Module | Problem | Discriminators | Exclusions | Evidence | Root cause | Lifecycle | Allow_exact | Status |",
			"|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
			"",
		].join("\n"),
	);
	const step = makeStepContent();
	for (const name of ["01-identify.md", "02-investigate.md", "03-synthesize.md"]) {
		writeFileSync(join(analysis, name), step);
	}
	return { root, ticket, analysis };
}

/** The four analysis files a completed working set holds. */
export function makeStepContents(overrides: Record<string, string> = {}): Record<string, string> {
	const step = makeStepContent();
	return {
		"state.md": "---\n---\n",
		"01-identify.md": step,
		"02-investigate.md": step,
		"03-synthesize.md": step,
		...overrides,
	};
}

/** The working set holding at most the one file a named step writes. */
export function makeStepFileSet(step: string, content?: string): Record<string, string> {
	const filename = STEP_FILES[["identify", "investigate", "synthesize"].indexOf(step)];
	return content === undefined || filename === undefined ? {} : { [filename]: content };
}

/** A parsed identification record; override one field per case. */
export function makeTicketRecord(overrides: Partial<TicketIdentification> = {}): TicketIdentification {
	return { symptom_ids: [], known_problem_ids: [], identification_verdict: "no_match", ...overrides };
}

/** A register row; override one field to make it malformed in one dimension. */ export interface RegisterRow {
	readonly id: string;
	readonly date: string;
	readonly team: string;
	readonly symptom: string;
	readonly system: string;
	readonly module: string;
	readonly problem: string;
	readonly discriminators: string;
	readonly exclusions: string;
	readonly evidence: string;
	readonly rootCause: string;
	readonly lifecycle: string;
	readonly allowExact: string;
	readonly status: string;
}

const REGISTER_COLUMNS = [
	"id",
	"date",
	"team",
	"symptom",
	"system",
	"module",
	"problem",
	"discriminators",
	"exclusions",
	"evidence",
	"rootCause",
	"lifecycle",
	"allowExact",
	"status",
] as const;

export function makeRegisterRow(overrides: Partial<RegisterRow> = {}): RegisterRow {
	return {
		id: "P-001",
		date: "2026-01-01",
		team: "incident",
		symptom: "S-05",
		system: "sys",
		module: "mod",
		problem: "slow CDN",
		discriminators: "host=cdn-a",
		exclusions: "host=cdn-b",
		evidence: "log:42",
		rootCause: "cache miss",
		lifecycle: "active",
		allowExact: "yes",
		status: "open",
		...overrides,
	};
}

/** A whole register document from rows, or from a raw malformed line. */
export function makeRegister(...rows: Array<RegisterRow | string>): string {
	const rendered = rows.map((row) =>
		typeof row === "string" ? row : `| ${REGISTER_COLUMNS.map((column) => row[column]).join(" | ")} |`,
	);
	return [
		"## Register",
		"",
		`| ${REGISTER_COLUMNS.map((column) => column).join(" | ")} |`,
		"|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
		...rendered,
		"",
	].join("\n");
}

export function makeProblem(overrides: Partial<ProblemFields> = {}): Problem {
	const created = Problem.create({
		id: "P-001",
		team: "incident",
		symptom: "S-05",
		lifecycle: "active",
		allowExact: "yes",
		status: "open",
		...overrides,
	});
	if (!(created instanceof Problem)) {
		throw new Error(`invalid problem fixture (${created.code}): ${created.message}`);
	}
	return created;
}

/**
 * The declared rows of a register document, as the diagnostic-knowledge check
 * receives them: every row the register declares, valid or not.
 */
export function makeProblemRows(...rows: readonly RegisterRow[]): ProblemRow[] {
	return rows.map((row) => ({ id: row.id, symptom: row.symptom }));
}

/** The managed baseline symptom register the diagnostic-knowledge checks read. */
export const BASELINE_SYMPTOMS = ["| ID | Symptom |", "|---|---|", "| S-05 | Network |", ""].join("\n");

/** A destination symptom register that declares no class. */
export const EMPTY_LOCAL_SYMPTOMS = ["| ID | Symptom |", "|---|---|", ""].join("\n");

export const EMPTY_LOCAL_PROBLEMS = [
	"| ID | Date | Team | Symptom | System | Module | Problem | Discriminators | Exclusions | Evidence | Root cause | Lifecycle | Allow_exact | Status |",
	"|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
	"",
].join("\n");

/** One class a destination symptom register declares. */
export interface SymptomRow {
	readonly id: string;
	readonly description: string;
}

/**
 * A destination symptom register that declares the given classes.
 *
 * The register is the two-column table the diagnostic-knowledge check reads: the
 * identifier is the first column and the description is the second.
 */
export function makeLocalSymptoms(rows: readonly SymptomRow[]): string {
	return ["| ID | Symptom |", "|---|---|", ...rows.map((row) => `| ${row.id} | ${row.description} |`), ""].join("\n");
}

/**
 * Run the diagnostic-knowledge check over the given registers.
 *
 * The check owns the symptom-identifier grammar, so it is the boundary that
 * observes whether an identifier is read as a class, rejected, or read as a
 * destination-owned class.
 */
export function checkDiagnosticKnowledge(overrides: Partial<DiagnosticKnowledgeInput> = {}): readonly string[] {
	return new ValidateDiagnosticKnowledge().execute({
		baselineSymptoms: BASELINE_SYMPTOMS,
		localSymptoms: EMPTY_LOCAL_SYMPTOMS,
		localProblemRows: makeProblemRows(),
		localSymptomsPath: "incidents/diagnostics/symptoms.md",
		localProblemsPath: "incidents/diagnostics/problems.md",
		...overrides,
	}).violations;
}

/** Rewrites `state.md` so the header carries a header written `minutesAgo` ago. */ export function writeFreshState(
	analysis: string,
	minutesAgo: number,
): void {
	const updated = new Date(Date.now() - minutesAgo * 60_000);
	const pad = (value: number) => String(value).padStart(2, "0");
	const stamp = `${updated.getFullYear()}-${pad(updated.getMonth() + 1)}-${pad(updated.getDate())}T${pad(updated.getHours())}:${pad(updated.getMinutes())}`;
	writeFileSync(
		join(analysis, "state.md"),
		[
			"---",
			'Phase: "synthesize"',
			'SLA-due: "2099-01-01T00:00Z"',
			'SLA-start: "2000-01-01T00:00Z"',
			'SLA-basis: "elapsed"',
			`Updated: "${stamp}"`,
			'Hypotheses-outstanding: "0/3"',
			'Query-budget: "0/6"',
			'identification_verdict: "no_match"',
			'Same-query-reruns: "0/2"',
			"---",
			"",
		].join("\n"),
	);
}

/**
 * A `state.md` document with every header field present, because the parser reports missing fields
 * before it reads any value. Each entry is supplied as whole YAML lines so a nested mapping or
 * list keeps its own shape.
 */
export function makeStateDocument(
	phaseLines: string | readonly string[] = 'Phase: "synthesize"',
	slaLine = 'SLA-due: "2099-01-01T00:00"',
): string {
	const phase = Array.isArray(phaseLines) ? phaseLines : [phaseLines];
	return [
		"---",
		...phase,
		slaLine,
		'Updated: "2000-01-01T00:00"',
		'Hypotheses-outstanding: "0/3"',
		'Query-budget: "0/6"',
		'identification_verdict: "no_match"',
		'Same-query-reruns: "0/2"',
		"---",
		"",
	].join("\n");
}

/** A ticket record whose frontmatter declares the given symptom identifiers. */
export function makeTicketDocument(symptomIds: readonly string[]): string {
	return [
		"---",
		"symptom_ids:",
		...symptomIds.map((id) => `  - ${id}`),
		"known_problem_ids: []",
		'identification_verdict: "pending"',
		"---",
		"",
	].join("\n");
}

/** The ticket folder every doubled ticket-set case reads. */
export const TICKET_DIR = "incidents/2026-01-01 #42";

/**
 * A doubled ticket folder: `contents` maps each file it holds to its text, and
 * `locations` says where a citation leads when that differs from its spelling.
 */
export function makeTicketFiles(
	contents: Readonly<Record<string, string>>,
	locations: Readonly<Record<string, CitationLocation>> = {},
) {
	const paths = Object.keys(contents);
	const files = mock<TicketFiles>();
	files.isFile.mockImplementation((_ticketDir, path) => Object.hasOwn(contents, path));
	files.isDirectory.mockImplementation((_ticketDir, path) => paths.some((held) => held.startsWith(`${path}/`)));
	files.readText.mockImplementation((_ticketDir, path) => contents[path]!);
	files.listEntries.mockImplementation((_ticketDir, path) => {
		const prefix = path === "" ? "" : `${path}/`;
		const held = paths.filter((name) => name.startsWith(prefix));
		return [...new Set(held.map((name) => name.slice(prefix.length).split("/")[0]!))];
	});
	files.listFilesUnder.mockImplementation((_ticketDir, path) => paths.filter((held) => held.startsWith(`${path}/`)));
	files.locateCitation.mockImplementation(
		(_ticketDir, citation) => locations[citation] ?? { kind: "relative", fromTicket: citation },
	);
	return files;
}

/** A ticket record whose body cites the given paths, one entry each. */
export function makeCitingTicket(...citations: readonly string[]): string {
	return [makeTicketDocument([]), ...citations.map((path) => `- **path:** ${path}`), ""].join("\n");
}

/** Where the registers of a destination live. */
export const REGISTER_PATHS: DiagnosticRegisterPaths = {
	baselineSymptomsPath: ".aicore/core/knowledge/diagnostics/symptoms.md",
	localSymptomsPath: "incidents/diagnostics/symptoms.md",
	localProblemsPath: "incidents/diagnostics/problems.md",
};
