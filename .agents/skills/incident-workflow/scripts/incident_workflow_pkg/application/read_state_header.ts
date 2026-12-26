import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";

export class ReadStateHeader {
	readonly #files: Pick<IncidentFiles, "readText">;
	readonly #records: Pick<IncidentRecords, "parseStateHeader">;

	constructor(files: Pick<IncidentFiles, "readText">, records: Pick<IncidentRecords, "parseStateHeader">) {
		this.#files = files;
		this.#records = records;
	}

	execute(statePath: string): ParsedRecord<AnalysisHeader> {
		return this.#records.parseStateHeader(this.#files.readText(statePath), statePath);
	}
}
