import { checkUnknownConsumption } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import { evaluatePreClose } from "#scripts/incident_workflow_pkg/domain/close-out.ts";
import type { TicketIdentification } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import { checkSlaClock } from "#scripts/incident_workflow_pkg/domain/session-clock.ts";
import type { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import type { CloseOutSnapshot } from "#scripts/incident_workflow_pkg/domain/ports.ts";

export class ValidatePreClose {
	readonly #clock: () => Date;
	constructor(clock: () => Date) {
		this.#clock = clock;
	}
	execute(
		snapshot: CloseOutSnapshot,
		ticket: ParsedRecord<TicketIdentification> | null,
		header: ParsedRecord<AnalysisHeader> | null,
		registerRows: readonly Problem[],
	) {
		const violations = evaluatePreClose(snapshot, ticket, header, registerRows);
		const warnings: string[] = [];
		if (header !== null && !("error" in header)) {
			const sla = checkSlaClock(header.value, this.#clock());
			if (sla !== undefined) warnings.push(sla);
			warnings.push(...checkUnknownConsumption(header.value));
		}
		return { violations, warnings };
	}
}
