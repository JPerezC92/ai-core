import type { ValidateDiagnosticKnowledge } from "./validate_diagnostic_knowledge.ts";
import type { IncidentFiles } from "#scripts/incident_workflow_pkg/domain/ports.ts";

/** Where the baseline and destination registers live. */
export interface DiagnosticRegisterPaths {
	readonly baselineSymptomsPath: string;
	readonly localSymptomsPath: string;
	readonly localProblemsPath: string;
}

export class CheckDiagnosticRegisters {
	readonly #files: Pick<IncidentFiles, "isFile" | "readText" | "loadProblemRows">;
	readonly #validate: ValidateDiagnosticKnowledge;

	constructor(
		files: Pick<IncidentFiles, "isFile" | "readText" | "loadProblemRows">,
		validate: ValidateDiagnosticKnowledge,
	) {
		this.#files = files;
		this.#validate = validate;
	}

	execute(paths: DiagnosticRegisterPaths) {
		const read = (path: string) => (this.#files.isFile(path) ? this.#files.readText(path) : null);
		return this.#validate.execute({
			baselineSymptoms: read(paths.baselineSymptomsPath),
			localSymptoms: read(paths.localSymptomsPath),
			localProblemRows: this.#files.loadProblemRows(paths.localProblemsPath),
			localSymptomsPath: paths.localSymptomsPath,
			localProblemsPath: paths.localProblemsPath,
		});
	}
}
