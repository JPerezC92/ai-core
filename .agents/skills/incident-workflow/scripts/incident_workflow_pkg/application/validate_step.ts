export class ValidateStep {
	readonly #clock: () => Date;
	constructor(clock: () => Date) {
		this.#clock = clock;
	}
	execute(header: AnalysisHeader, contents: Readonly<Record<string, string>>, step: string, directory: string) {
		const index = STEP_NAMES.findIndex((name) => name === step);
		const filename = STEP_FILES[index] ?? `${step}.md`;
		const content = contents[filename];
		if (content === undefined)
			return {
				violations: [`STEP-NOT-WRITTEN: step ${step} (${filename}) not yet written in ${directory}`],
				warnings: [] as string[],
			};
		const violations = [...checkPhase(header), ...checkIdentificationVerdict(header)];
		violations.push(...checkStepSections(content, filename), ...checkFillTokens(content, filename));
		violations.push(...checkKillSwitches(header));
		const warnings: string[] = [...checkUnknownConsumption(header)];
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
	checkFillTokens,
	checkStepSections,
	STEP_FILES,
	STEP_NAMES,
} from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
