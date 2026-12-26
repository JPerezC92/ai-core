import type { CheckDiagnosticRegisters, DiagnosticRegisterPaths } from "./check_diagnostic_registers.ts";
import type { ReadTicketSet } from "./read_ticket_set.ts";
import type { ValidateCloseOut } from "./validate_close_out.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";

/** Checks a collapsed ticket set; a broken diagnostic register blocks it, and a skipped close checks none. */
export class CheckCloseOut {
	readonly #readTicketSet: ReadTicketSet;
	readonly #checkRegisters: CheckDiagnosticRegisters;
	readonly #files: Pick<IncidentFiles, "loadProblemRegister">;
	readonly #records: Pick<IncidentRecords, "parseTicketRecord">;
	readonly #validate: ValidateCloseOut;

	constructor(
		readTicketSet: ReadTicketSet,
		checkRegisters: CheckDiagnosticRegisters,
		files: Pick<IncidentFiles, "loadProblemRegister">,
		records: Pick<IncidentRecords, "parseTicketRecord">,
		validate: ValidateCloseOut,
	) {
		this.#readTicketSet = readTicketSet;
		this.#checkRegisters = checkRegisters;
		this.#files = files;
		this.#records = records;
		this.#validate = validate;
	}

	execute(ticketDir: string, registerPaths: DiagnosticRegisterPaths) {
		const snapshot = this.#readTicketSet.execute(ticketDir);
		const [ticketFileName] = snapshot.ticketFileNames;
		const ticket =
			snapshot.ticketContent !== null && snapshot.ticketFileNames.length === 1
				? this.#records.parseTicketRecord(snapshot.ticketContent, ticketFileName!)
				: null;
		// The register is consulted only for a parsed durable ticket record: an
		// unparsed record carries no identification to check against it.
		const register =
			ticket !== null && "value" in ticket
				? this.#files.loadProblemRegister(registerPaths.localProblemsPath)
				: [];
		const outcome = this.#validate.execute(snapshot, ticket, register);
		if (outcome.kind === "skipped") return { outcome, ticketFileName };
		const registers = this.#checkRegisters.execute(registerPaths);
		const violations = [...registers.violations, ...outcome.violations];
		return { outcome: { ...outcome, violations }, ticketFileName };
	}
}
