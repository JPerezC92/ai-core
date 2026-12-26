/** The postconditions of a ticket's durable set, before and after the working set collapses. */

import {
	checkIdentificationVerdict,
	checkKillSwitches,
	checkPhase,
} from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import type { AnalysisHeader, ParsedRecord } from "#scripts/incident_workflow_pkg/domain/analysis-header.ts";
import { checkIdentificationConsistency } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import type { TicketIdentification } from "#scripts/incident_workflow_pkg/domain/identification.ts";
import type { CloseOutSnapshot } from "#scripts/incident_workflow_pkg/domain/ports.ts";
import type { Problem } from "#scripts/incident_workflow_pkg/domain/problem.ts";
import {
	checkFillTokens,
	checkStepSections,
	REQUIRED_ANALYSIS_FILES,
	STATE_FILE,
	STEP,
	STEP_FILES,
} from "#scripts/incident_workflow_pkg/domain/step-documents.ts";

function checkCitationShapes(paths: readonly string[], prefix: "PRE-CLOSE-11" | "CLOSE-8"): string[] {
	return paths
		.filter((path) => !/^screenshots\/response-\d+\/[^/]+$/.test(path))
		.map((path) => `${prefix}: cited path is not screenshots/response-<digits>/<filename>: ${path}`);
}

export function evaluatePreClose(
	snapshot: CloseOutSnapshot,
	ticket: ParsedRecord<TicketIdentification> | null,
	header: ParsedRecord<AnalysisHeader> | null,
	registerRows: readonly Problem[],
): string[] {
	const violations: string[] = [];
	if (!snapshot.ticketFileNames.length) violations.push("PRE-CLOSE-0: ticket_<id>.md not found");
	else if (snapshot.ticketFileNames.length > 1)
		violations.push(`PRE-CLOSE-1: multiple ticket_<id>.md records found: ${snapshot.ticketFileNames.join(", ")}`);
	const actual = new Set(snapshot.workingAnalysisFiles);
	const required = new Set(REQUIRED_ANALYSIS_FILES);
	for (const name of [...required].sort())
		if (!Object.hasOwn(snapshot.analysisContents, name))
			violations.push(`PRE-CLOSE-2: required analysis file missing: ${name}`);
	for (const name of [...actual].sort())
		if (!required.has(name)) violations.push(`PRE-CLOSE-2: unexpected analysis file present: ${name}`);
	if (!snapshot.responseDraftPresent) violations.push("PRE-CLOSE-3: response-draft.md not found");
	if (!snapshot.screenshotsDirPresent) violations.push("PRE-CLOSE-4: screenshots/ not found");
	if (!snapshot.validationsDirPresent) violations.push("PRE-CLOSE-5: validations/ not found");
	for (const path of snapshot.unsafeTicketPaths)
		violations.push(`PRE-CLOSE-6: cited path escapes the ticket root: ${path}`);
	for (const path of snapshot.missingTicketPaths)
		violations.push(`PRE-CLOSE-7: cited path is not an existing file: ${path}`);
	violations.push(...checkCitationShapes(snapshot.citedPaths, "PRE-CLOSE-11"));
	if (ticket !== null) {
		if ("error" in ticket) violations.push(`PRE-CLOSE-8: ticket record cannot be parsed: ${ticket.error}`);
		else
			violations.push(
				...checkIdentificationConsistency(
					ticket.value.identification_verdict,
					ticket.value.known_problem_ids,
					registerRows,
				),
			);
	}
	if (header !== null) {
		if ("error" in header) violations.push(`PRE-CLOSE-9: state.md cannot be parsed: ${header.error}`);
		else {
			violations.push(...checkPhase(header.value));
			if (header.value.Phase.trim() !== STEP.synthesize)
				violations.push("PRE-CLOSE-10: state.md Phase must be 'synthesize'");
			violations.push(...checkIdentificationVerdict(header.value), ...checkKillSwitches(header.value));
			const state = snapshot.analysisContents[STATE_FILE];
			if (state !== undefined) violations.push(...checkFillTokens(state, STATE_FILE));
		}
	}
	for (const filename of STEP_FILES) {
		const content = snapshot.analysisContents[filename];
		if (content === undefined) continue;
		violations.push(...checkStepSections(content, filename), ...checkFillTokens(content, filename));
	}
	return violations;
}

/**
 * The outcome of one close-out evaluation: the close is skipped because no
 * durable ticket record exists, or the durable set is checked against the
 * close-out postconditions.
 */
export type CloseOutEvaluation =
	| { readonly kind: "skipped"; readonly code: "CLOSE-0"; readonly reason: string }
	| { readonly kind: "postconditions"; readonly violations: readonly string[] };

export function evaluateCloseOut(snapshot: CloseOutSnapshot): CloseOutEvaluation {
	if (!snapshot.ticketFileNames.length)
		return { kind: "skipped", code: "CLOSE-0", reason: "ticket_<id>.md not found" };
	const violations: string[] = [];
	if (snapshot.ticketFileNames.length > 1)
		violations.push(`CLOSE-6: multiple ticket_<id>.md records found: ${snapshot.ticketFileNames.join(", ")}`);
	for (const name of snapshot.workingAnalysisFiles)
		violations.push(`CLOSE-1: working analysis file remains after close: ${name}`);
	if (snapshot.responseDraftPresent) violations.push("CLOSE-2: response-draft.md remains after close");
	if (!snapshot.screenshotsDirPresent) violations.push("CLOSE-3: screenshots/ missing from the durable set");
	if (!snapshot.validationsDirPresent) violations.push("CLOSE-4: validations/ missing from the durable set");
	for (const path of snapshot.missingImagePaths)
		violations.push(`CLOSE-5: cited image path is not an existing file inside the ticket folder: ${path}`);
	violations.push(...checkCitationShapes(snapshot.citedPaths, "CLOSE-8"));
	for (const path of snapshot.leftoverDownloadFiles)
		violations.push(`CLOSE-9: unused download file remains after close: ${path}`);
	return { kind: "postconditions", violations };
}
