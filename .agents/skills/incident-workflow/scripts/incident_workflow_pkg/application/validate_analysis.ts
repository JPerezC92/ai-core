export class ValidateAnalysis {
	readonly #clock: () => Date;
	constructor(clock: () => Date) {
		this.#clock = clock;
	}
	execute(header: AnalysisHeader, contents: Readonly<Record<string, string>>, directory: string) {
		const violations = [...checkPhase(header), ...checkIdentificationVerdict(header)];
		const rank = STEP_NAMES.findIndex((name) => name === header.Phase.trim()) + 1;
		const existence = rank ? checkStepFilesExist(contents, directory, rank) : { violations: [], warnings: [] };
		violations.push(...existence.violations);
		for (const [index, filename] of STEP_FILES.entries()) {
			const content = contents[filename];
			if (content === undefined) continue;
			violations.push(...checkStepSections(content, filename));
			if (index + 1 <= rank) violations.push(...checkFillTokens(content, filename));
		}
		violations.push(...checkKillSwitches(header));
		const now = this.#clock();
		const warnings = [...existence.warnings, ...checkUnknownConsumption(header)];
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
	checkStepFilesExist,
	checkStepSections,
	STEP_FILES,
	STEP_NAMES,
} from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
