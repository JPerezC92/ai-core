export class ValidateScaffold {
	readonly #clock: () => Date;
	constructor(clock: () => Date) {
		this.#clock = clock;
	}
	execute(header: AnalysisHeader, contents: Readonly<Record<string, string>>, directory: string) {
		const existence = checkStepFilesExist(contents, directory, STEP_FILES.length);
		const violations = [...checkPhase(header), ...checkIdentificationVerdict(header), ...existence.violations];
		for (const filename of STEP_FILES) {
			const content = contents[filename];
			if (content === undefined) continue;
			violations.push(...checkStepSections(content, filename));
		}
		violations.push(...checkKillSwitches(header));
		const warnings = [...existence.warnings, ...checkUnknownConsumption(header)];
		const now = this.#clock();
		const sla = checkSlaClock(header, now);
		const concurrent = checkConcurrentSession(header, now);
		if (sla !== undefined) warnings.push(sla);
		if (concurrent !== undefined) warnings.push(concurrent);
		return { violations, warnings };
	}
}
import {
	checkIdentificationVerdict,
	checkKillSwitches,
	checkPhase,
	checkUnknownConsumption,
} from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { AnalysisHeader } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import { checkConcurrentSession, checkSlaClock } from "#scripts/incident_workflow_pkg/domain/session-clock.ts";
import {
	checkStepFilesExist,
	checkStepSections,
	STEP_FILES,
} from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
