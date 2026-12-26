import type { CheckDiagnosticRegisters, DiagnosticRegisterPaths } from "./check_diagnostic_registers.ts";
import type { ReadTicketSet } from "./read_ticket_set.ts";
import type { ValidatePreClose } from "./validate_pre_close.ts";
import type { IncidentFiles, IncidentRecords } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { STATE_FILE } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

/** Checks a ticket set before its working set collapses; a broken diagnostic register blocks it. */
export class CheckPreClose {
	readonly #readTicketSet: ReadTicketSet;
	readonly #checkRegisters: CheckDiagnosticRegisters;
	readonly #files: Pick<IncidentFiles, "loadProblemRegister">;
	readonly #records: IncidentRecords;
	readonly #validate: ValidatePreClose;

	constructor(
		readTicketSet: ReadTicketSet,
		checkRegisters: CheckDiagnosticRegisters,
		files: Pick<IncidentFiles, "loadProblemRegister">,
		records: IncidentRecords,
		validate: ValidatePreClose,
	) {
		this.#readTicketSet = readTicketSet;
		this.#checkRegisters = checkRegisters;
		this.#files = files;
		this.#records = records;
		this.#validate = validate;
	}

	execute(ticketDir: string, registerPaths: DiagnosticRegisterPaths) {
		const snapshot = this.#readTicketSet.execute(ticketDir);
		const register = this.#files.loadProblemRegister(registerPaths.localProblemsPath);
		const [ticketFileName] = snapshot.ticketFileNames;
		const ticket =
			snapshot.ticketContent !== null && snapshot.ticketFileNames.length === 1
				? this.#records.parseTicketRecord(snapshot.ticketContent, ticketFileName!)
				: null;
		const state = snapshot.analysisContents[STATE_FILE];
		const header = state === undefined ? null : this.#records.parseStateHeader(state, STATE_FILE);
		const { violations, warnings } = this.#validate.execute(snapshot, ticket, header, register);
		const registers = this.#checkRegisters.execute(registerPaths);
		return { violations: [...registers.violations, ...violations], warnings, ticketFileName };
	}
}
