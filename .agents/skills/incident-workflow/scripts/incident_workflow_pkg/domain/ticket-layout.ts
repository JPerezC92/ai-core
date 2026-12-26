/** The documents and folders of a ticket folder, relative to it. */

export const TICKET_LAYOUT = {
	analysis: "analysis",
	downloads: "downloads",
	responseDraft: "response-draft.md",
	screenshots: "screenshots",
	validations: "validations",
} as const;

/** Whether a name is spelled like a durable ticket record, `ticket_<id>.md`. */
export function isTicketRecordName(name: string): boolean {
	return /^ticket_.*\.md$/.test(name);
}

/** Whether a name in the analysis folder is spelled like a working analysis document. */
export function isAnalysisDocumentName(name: string): boolean {
	return name.endsWith(".md");
}
