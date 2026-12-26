import { readCitedPaths, routeInsideTicket } from "#scripts/incident_workflow_pkg/domain/citations.ts";
import { extractPublicPayload, readUserPlacementRequest } from "#scripts/incident_workflow_pkg/domain/close-out.ts";
import type { CloseOutSnapshot, TicketFiles } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import { REQUIRED_ANALYSIS_FILES } from "#scripts/incident_workflow_pkg/domain/step-documents.ts";
import {
	isAnalysisDocumentName,
	isTicketRecordName,
	TICKET_LAYOUT,
} from "#scripts/incident_workflow_pkg/domain/ticket-layout.ts";

/** Reads what a ticket folder holds before and after its working set collapses. */
export class ReadTicketSet {
	readonly #files: TicketFiles;

	constructor(files: TicketFiles) {
		this.#files = files;
	}

	execute(ticketDir: string): CloseOutSnapshot {
		const files = this.#files;
		const analysisPath = (name: string) => `${TICKET_LAYOUT.analysis}/${name}`;
		const workingAnalysisFiles = files
			.listEntries(ticketDir, TICKET_LAYOUT.analysis)
			.filter((name) => isAnalysisDocumentName(name) && files.isFile(ticketDir, analysisPath(name)))
			.sort();
		const analysisContents: Record<string, string> = {};
		for (const name of REQUIRED_ANALYSIS_FILES) {
			if (files.isFile(ticketDir, analysisPath(name)))
				analysisContents[name] = files.readText(ticketDir, analysisPath(name));
		}
		const ticketFileNames = files
			.listEntries(ticketDir, "")
			.filter((name) => isTicketRecordName(name) && files.isFile(ticketDir, name))
			.sort();
		const ticketContent = ticketFileNames.length === 1 ? files.readText(ticketDir, ticketFileNames[0]!) : null;
		const citedPaths = ticketContent === null ? [] : readCitedPaths(ticketContent);
		const responseDraftPresent = files.isFile(ticketDir, TICKET_LAYOUT.responseDraft);
		const responseDraftContent = responseDraftPresent
			? files.readText(ticketDir, TICKET_LAYOUT.responseDraft)
			: null;
		return {
			ticketFileNames,
			ticketContent,
			citedPaths,
			workingAnalysisFiles,
			analysisContents,
			...this.#classifyCitations(ticketDir, citedPaths),
			responseDraftPresent,
			responseDraftPublicPayload:
				responseDraftContent === null ? null : extractPublicPayload(responseDraftContent),
			userPlacementRequest: responseDraftContent === null ? null : readUserPlacementRequest(responseDraftContent),
			screenshotsDirPresent: files.isDirectory(ticketDir, TICKET_LAYOUT.screenshots),
			validationsDirPresent: files.isDirectory(ticketDir, TICKET_LAYOUT.validations),
			leftoverDownloadFiles: files.listFilesUnder(ticketDir, TICKET_LAYOUT.downloads).sort(),
		};
	}

	#classifyCitations(ticketDir: string, citedPaths: readonly string[]) {
		const missingImagePaths: string[] = [];
		const missingTicketPaths: string[] = [];
		const unsafeTicketPaths: string[] = [];
		for (const path of citedPaths) {
			const route = routeInsideTicket(this.#files.locateCitation(ticketDir, path));
			// An unsafe citation is never looked up: the check reads nothing outside the ticket folder.
			if (route !== null && this.#files.isFile(ticketDir, route)) continue;
			missingImagePaths.push(path);
			(route === null ? unsafeTicketPaths : missingTicketPaths).push(path);
		}
		return { missingImagePaths, missingTicketPaths, unsafeTicketPaths };
	}
}
