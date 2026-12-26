import type { ValidateAnalysis } from "./validate_analysis.ts";
import type { ValidateScaffold } from "./validate_scaffold.ts";
import type { ValidateStep } from "./validate_step.ts";
import type { AnalysisHeader } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { IncidentFiles } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import type { StepName } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

/** How strictly a working analysis is checked. */
export type AnalysisCheck =
	| { readonly kind: "analysis" }
	| { readonly kind: "scaffold" }
	| { readonly kind: "step"; readonly step: StepName };

export class CheckWorkingAnalysis {
	readonly #files: Pick<IncidentFiles, "loadStepFiles" | "listAnalysisFiles">;
	readonly #validateAnalysis: ValidateAnalysis;
	readonly #validateScaffold: ValidateScaffold;
	readonly #validateStep: ValidateStep;

	constructor(
		files: Pick<IncidentFiles, "loadStepFiles" | "listAnalysisFiles">,
		validateAnalysis: ValidateAnalysis,
		validateScaffold: ValidateScaffold,
		validateStep: ValidateStep,
	) {
		this.#files = files;
		this.#validateAnalysis = validateAnalysis;
		this.#validateScaffold = validateScaffold;
		this.#validateStep = validateStep;
	}

	execute(check: AnalysisCheck, header: AnalysisHeader, directory: string) {
		const contents = this.#files.loadStepFiles(directory);
		const findings =
			check.kind === "scaffold"
				? this.#validateScaffold.execute(header, contents, directory)
				: check.kind === "step"
					? this.#validateStep.execute(header, contents, check.step, directory)
					: this.#validateAnalysis.execute(header, contents, directory);
		return {
			...findings,
			analysisFiles: check.kind === "analysis" ? this.#files.listAnalysisFiles(directory) : [],
		};
	}
}
