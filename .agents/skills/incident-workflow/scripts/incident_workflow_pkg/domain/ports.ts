import type { AnalysisHeader, ParsedRecord } from "./analysis-header.ts";
import type { TicketIdentification } from "./identification.ts";
import type { Problem } from "./problem.ts";

export interface CloseOutSnapshot {
	readonly ticketFileNames: string[];
	readonly ticketContent: string | null;
	readonly citedPaths: string[];
	readonly workingAnalysisFiles: string[];
	readonly analysisContents: Record<string, string>;
	readonly responseDraftPresent: boolean;
	readonly screenshotsDirPresent: boolean;
	readonly validationsDirPresent: boolean;
	readonly missingImagePaths: string[];
	readonly missingTicketPaths: string[];
	readonly unsafeTicketPaths: string[];
	readonly leftoverDownloadFiles: string[];
}

/**
 * A problem-register row as the register declares it, before any field is
 * validated: a row that breaks an invariant is still a row the register
 * declares, so the diagnostic-knowledge check reports it instead of losing it.
 * `defect` says why the matcher leaves the row out.
 */
export interface ProblemRow {
	readonly id: string;
	readonly symptom: string;
	readonly defect?: string;
}

export interface IncidentFiles {
	readText(path: string): string;
	isFile(path: string): boolean;
	loadStepFiles(analysisDir: string): Record<string, string>;
	/** Each file a complete working analysis requires, and whether the directory holds it. */
	listAnalysisFiles(analysisDir: string): { readonly name: string; readonly present: boolean }[];
	loadCloseOutSnapshot(ticketDir: string): CloseOutSnapshot;
	/** The incident rows the register declares; an absent register declares none. */
	loadProblemRegister(path: string): Problem[];
	/** The declared rows of the register, or `null` when the register is absent. */
	loadProblemRows(path: string): ProblemRow[] | null;
}

/** Decoding of the documents a ticket holds; `source` names the document in a refusal. */
export interface IncidentRecords {
	parseStateHeader(content: string, source: string): ParsedRecord<AnalysisHeader>;
	parseTicketRecord(content: string, source: string): ParsedRecord<TicketIdentification>;
}

/** The filesystem facts register initialization needs. */
export interface RegisterInitializationPorts {
	readonly isFile: (path: string) => boolean;
	readonly readText: (path: string) => string;
	readonly writeText: (path: string, content: string) => void;
	readonly ensureDirectory: (path: string) => void;
	readonly loadProblemRows: (path: string) => readonly ProblemRow[] | null;
}
