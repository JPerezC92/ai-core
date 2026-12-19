import { describe, expect, it } from "vitest";

import { InitializeLocalRegisters } from "#scripts/incident_workflow_pkg/application/initialize_local_registers.ts";
import type {
	DiagnosticKnowledgeFindings,
	DiagnosticKnowledgeInput,
	ValidateDiagnosticKnowledge,
} from "#scripts/incident_workflow_pkg/application/validate_diagnostic_knowledge.ts";
import type { ProblemRow } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import {
	BASELINE_SYMPTOMS,
	EMPTY_LOCAL_PROBLEMS,
	EMPTY_LOCAL_SYMPTOMS,
	makeLocalSymptoms,
	makeProblemRows,
	makeRegisterRow,
} from "#tests/support/incident-validator-fixtures.ts";

const SYMPTOMS = "incidents/diagnostics/symptoms.md";
const PROBLEMS = "incidents/diagnostics/problems.md";
const SYMPTOMS_TEMPLATE = "skill/references/local-symptoms-template.md";
const PROBLEMS_TEMPLATE = "skill/references/local-problems-template.md";
const BASELINE = ".aicore/core/knowledge/diagnostics/symptoms.md";

function makePorts(initial: Record<string, string> = {}, problemRows: readonly ProblemRow[] | null = []) {
	const files = new Map(Object.entries(initial));
	const directories: string[] = [];
	return {
		files,
		directories,
		ports: {
			isFile: (path: string) => files.has(path),
			readText: (path: string) => {
				const value = files.get(path);
				if (value === undefined) throw new Error(`missing ${path}`);
				return value;
			},
			writeText: (path: string, content: string) => {
				files.set(path, content);
			},
			ensureDirectory: (path: string) => {
				directories.push(path);
			},
			loadProblemRows: (path: string): readonly ProblemRow[] | null => (files.has(path) ? problemRows : null),
		},
	};
}

function makeKnowledgeDouble(violations: readonly string[] = []) {
	const inputs: DiagnosticKnowledgeInput[] = [];
	const collaborator: ValidateDiagnosticKnowledge = {
		execute(input: DiagnosticKnowledgeInput): DiagnosticKnowledgeFindings {
			inputs.push(input);
			return { violations };
		},
	};
	return { collaborator, inputs };
}

function request() {
	return {
		localSymptomsPath: SYMPTOMS,
		localProblemsPath: PROBLEMS,
		localSymptomsTemplate: SYMPTOMS_TEMPLATE,
		localProblemsTemplate: PROBLEMS_TEMPLATE,
		baselineSymptomsPath: BASELINE,
	};
}

function seedTemplates(): Record<string, string> {
	return {
		[SYMPTOMS_TEMPLATE]: EMPTY_LOCAL_SYMPTOMS,
		[PROBLEMS_TEMPLATE]: EMPTY_LOCAL_PROBLEMS,
		[BASELINE]: BASELINE_SYMPTOMS,
	};
}

describe("authorized register initialization", () => {
	it("creates both registers when neither exists and validates the resulting state", () => {
		const rows = makeProblemRows();
		const memory = makePorts(seedTemplates(), rows);
		const knowledge = makeKnowledgeDouble();

		const result = new InitializeLocalRegisters(memory.ports, knowledge.collaborator).execute(request());

		expect(result).toEqual({
			created: [SYMPTOMS, PROBLEMS],
			kept: [],
			violations: [],
		});
		expect(memory.files.get(SYMPTOMS)).toBe(EMPTY_LOCAL_SYMPTOMS);
		expect(memory.files.get(PROBLEMS)).toBe(EMPTY_LOCAL_PROBLEMS);
		expect(memory.directories).toEqual(["incidents/diagnostics", "incidents/diagnostics"]);
		expect(knowledge.inputs).toEqual([
			{
				baselineSymptoms: BASELINE_SYMPTOMS,
				localSymptoms: EMPTY_LOCAL_SYMPTOMS,
				localProblemRows: rows,
				localSymptomsPath: SYMPTOMS,
				localProblemsPath: PROBLEMS,
			},
		]);
	});

	it("never overwrites an existing register while creating the missing sibling", () => {
		const existing = makeLocalSymptoms([{ id: "LOCAL:S-01", description: "mine" }]);
		const memory = makePorts({ ...seedTemplates(), [SYMPTOMS]: existing });
		const knowledge = makeKnowledgeDouble();

		const result = new InitializeLocalRegisters(memory.ports, knowledge.collaborator).execute(request());

		expect(result.created).toEqual([PROBLEMS]);
		expect(result.kept).toEqual([SYMPTOMS]);
		expect(memory.files.get(SYMPTOMS)).toBe(existing);
		expect(memory.files.get(PROBLEMS)).toBe(EMPTY_LOCAL_PROBLEMS);
		expect(knowledge.inputs[0]?.localSymptoms).toBe(existing);
	});

	it("leaves both registers untouched when both already exist", () => {
		const symptoms = makeLocalSymptoms([{ id: "LOCAL:S-01", description: "mine" }]);
		const rows = makeProblemRows(makeRegisterRow({ symptom: "LOCAL:S-01" }));
		const memory = makePorts({ ...seedTemplates(), [SYMPTOMS]: symptoms, [PROBLEMS]: EMPTY_LOCAL_PROBLEMS }, rows);
		const knowledge = makeKnowledgeDouble();

		const result = new InitializeLocalRegisters(memory.ports, knowledge.collaborator).execute(request());

		expect(result).toEqual({
			created: [],
			kept: [SYMPTOMS, PROBLEMS],
			violations: [],
		});
		expect(memory.directories).toEqual([]);
		expect(knowledge.inputs[0]?.localProblemRows).toEqual(rows);
	});

	it("reports collaborator violations for an existing register without overwriting it", () => {
		const existing = makeLocalSymptoms([
			{ id: "LOCAL:S-01", description: "duplicate" },
			{ id: "LOCAL:S-01", description: "twice" },
		]);
		const reported = ["KNOWLEDGE-3: local symptom register defines an id twice: LOCAL:S-01"];
		const memory = makePorts({ ...seedTemplates(), [SYMPTOMS]: existing });
		const knowledge = makeKnowledgeDouble(reported);

		const result = new InitializeLocalRegisters(memory.ports, knowledge.collaborator).execute(request());

		expect(result.created).toEqual([PROBLEMS]);
		expect(result.kept).toEqual([SYMPTOMS]);
		expect(result.violations).toEqual(reported);
		expect(memory.files.get(SYMPTOMS)).toBe(existing);
		expect(knowledge.inputs[0]?.localSymptoms).toBe(existing);
	});

	it("passes null baseline symptoms to the validator when no baseline register is present", () => {
		const memory = makePorts({
			[SYMPTOMS_TEMPLATE]: EMPTY_LOCAL_SYMPTOMS,
			[PROBLEMS_TEMPLATE]: EMPTY_LOCAL_PROBLEMS,
		});
		const knowledge = makeKnowledgeDouble();

		new InitializeLocalRegisters(memory.ports, knowledge.collaborator).execute(request());

		expect(knowledge.inputs[0]?.baselineSymptoms).toBeNull();
	});
});
