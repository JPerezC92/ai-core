import type { ValidatePreClose } from "./validate_pre_close.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { STATE_FILE } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

export class CheckPreClose {
	readonly #files: Pick<IncidentFiles, "loadCloseOutSnapshot" | "loadProblemRegister">;
	readonly #records: IncidentRecords;
	readonly #validate: ValidatePreClose;

	constructor(
		files: Pick<IncidentFiles, "loadCloseOutSnapshot" | "loadProblemRegister">,
		records: IncidentRecords,
		validate: ValidatePreClose,
	) {
		this.#files = files;
		this.#records = records;
		this.#validate = validate;
	}

	execute(ticketDir: string, registerPath: string) {
		const snapshot = this.#files.loadCloseOutSnapshot(ticketDir);
		const register = this.#files.loadProblemRegister(registerPath);
		const [ticketFileName] = snapshot.ticketFileNames;
		const ticket =
			snapshot.ticketContent !== null && snapshot.ticketFileNames.length === 1
				? this.#records.parseTicketRecord(snapshot.ticketContent, ticketFileName!)
				: null;
		const state = snapshot.analysisContents[STATE_FILE];
		const header = state === undefined ? null : this.#records.parseStateHeader(state, STATE_FILE);
		return { ...this.#validate.execute(snapshot, ticket, header, register), ticketFileName };
	}
}
