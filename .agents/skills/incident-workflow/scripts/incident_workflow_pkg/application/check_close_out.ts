import type { ValidateCloseOut } from "./validate_close_out.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";

export class CheckCloseOut {
	readonly #files: Pick<IncidentFiles, "loadCloseOutSnapshot" | "loadProblemRegister">;
	readonly #records: Pick<IncidentRecords, "parseTicketRecord">;
	readonly #validate: ValidateCloseOut;

	constructor(
		files: Pick<IncidentFiles, "loadCloseOutSnapshot" | "loadProblemRegister">,
		records: Pick<IncidentRecords, "parseTicketRecord">,
		validate: ValidateCloseOut,
	) {
		this.#files = files;
		this.#records = records;
		this.#validate = validate;
	}

	execute(ticketDir: string, registerPath: string) {
		const snapshot = this.#files.loadCloseOutSnapshot(ticketDir);
		const [ticketFileName] = snapshot.ticketFileNames;
		const ticket =
			snapshot.ticketContent !== null && snapshot.ticketFileNames.length === 1
				? this.#records.parseTicketRecord(snapshot.ticketContent, ticketFileName!)
				: null;
		// The register is consulted only for a parsed durable ticket record: an
		// unparsed record carries no identification to check against it.
		const register = ticket !== null && "value" in ticket ? this.#files.loadProblemRegister(registerPath) : [];
		return { outcome: this.#validate.execute(snapshot, ticket, register), ticketFileName };
	}
}
