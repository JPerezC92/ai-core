import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { IncidentFiles, ProblemRow } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import type { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import { REQUIRED_ANALYSIS_FILES, STEP_FILES } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
import { statOrMissing } from "./path_stat.ts";
import { parseProblemRegister, readProblemRows } from "./records.ts";

export class Filesystem implements IncidentFiles {
	readText(path: string): string {
		return readFileSync(path, "utf8");
	}

	isFile(path: string): boolean {
		return statOrMissing(path)?.isFile() ?? false;
	}

	loadStepFiles(analysisDir: string): Record<string, string> {
		const contents: Record<string, string> = {};
		for (const name of STEP_FILES) {
			const path = join(analysisDir, name);
			if (this.isFile(path)) contents[name] = this.readText(path);
		}
		return contents;
	}

	listAnalysisFiles(analysisDir: string): { name: string; present: boolean }[] {
		return REQUIRED_ANALYSIS_FILES.map((name) => ({ name, present: this.isFile(join(analysisDir, name)) }));
	}

	loadProblemRegister(path: string): Problem[] {
		if (!this.isFile(path)) return [];
		return parseProblemRegister(this.readText(path));
	}

	loadProblemRows(path: string): ProblemRow[] | null {
		if (!this.isFile(path)) return null;
		return readProblemRows(this.readText(path));
	}
}
