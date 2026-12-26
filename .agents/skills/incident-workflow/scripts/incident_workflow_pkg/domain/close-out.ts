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

interface TextSpan {
	readonly start: number;
	readonly end: number;
}

function stripHtmlComments(text: string): string {
	return text.replace(/<!--[\s\S]*?(?:-->|$)/g, (comment) => comment.replace(/[^\n]/g, " "));
}

function decodeEntities(text: string): string {
	const named: Record<string, string> = {
		nbsp: " ",
		ensp: " ",
		emsp: " ",
		thinsp: " ",
		zwsp: " ",
		zwnj: " ",
		zwj: " ",
		mdash: "—",
		ndash: "–",
		colon: ":",
		period: ".",
		hyphen: "-",
		minus: "-",
	};
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, body: string) => {
		if (body.startsWith("#")) {
			const codePoint =
				body[1] === "x" || body[1] === "X"
					? Number.parseInt(body.slice(2), 16)
					: Number.parseInt(body.slice(1), 10);
			return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
				? String.fromCodePoint(codePoint)
				: entity;
		}
		return named[body.toLowerCase()] ?? entity;
	});
}

function visibleText(fragment: string): string {
	return decodeEntities(
		fragment
			.replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
			.replace(/\{\{\s*image\s*\d+\s*\}\}/gi, " ")
			.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, " "),
	).replace(/\u00a0/g, " ");
}

function captionLabelKind(visible: string): "full" | "label-only" | "label-separator" | null {
	const normalized = visible
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^[\s*_]+/, "");
	const match = /^Imagen\s*\d+(.*)$/i.exec(normalized);
	if (match === null) return null;
	const rest = match[1] ?? "";
	if (/^\s*[—–:.-]\s*$/.test(rest)) return "label-separator";
	if (/^\s*[—–:.-]/.test(rest)) return "full";
	return rest.trim() === "" ? "label-only" : null;
}

function findImageSpans(text: string): TextSpan[] {
	const spans: TextSpan[] = [];
	const patterns = [
		/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi,
		/!\[[^\]]*\](?:\((?:[^()\\]|\\.|\([^()]*\))*\)|\[[^\]]*\])/g,
		/\{\{\s*image\s*\d+\s*\}\}/gi,
	];
	for (const pattern of patterns) {
		for (const match of text.matchAll(pattern)) {
			const start = match.index ?? 0;
			spans.push({ start, end: start + match[0].length });
		}
	}
	return spans;
}

function closingDelimiter(text: string, start: number, delimiter: string, lineEnd: number): number {
	const candidate = text.indexOf(delimiter, start);
	if (candidate === -1) return -1;
	if (candidate < lineEnd) return candidate;
	const blankLine = text.slice(start).search(/\n[ \t]*\r?\n/);
	const limit = blankLine === -1 ? text.length : start + blankLine;
	return candidate < limit ? candidate : -1;
}

function lineCaptionSpan(text: string, lineStart: number, lineEnd: number): TextSpan | null {
	const line = text.slice(lineStart, lineEnd);
	const leadingSpace = line.search(/\S/);
	if (leadingSpace === -1) return null;
	const contentStart = lineStart + leadingSpace;
	const leading = line.slice(leadingSpace);
	const emphasis = /^(\*\*|__|\*|_)/.exec(leading);
	if (emphasis !== null) {
		const delimiter = emphasis[1]!;
		const innerStart = contentStart + delimiter.length;
		const closeIndex = closingDelimiter(text, innerStart, delimiter, lineEnd);
		if (closeIndex !== -1) {
			const kind = captionLabelKind(visibleText(text.slice(innerStart, closeIndex)));
			if (kind === "full" || kind === "label-separator") {
				const afterClose = text.slice(closeIndex + delimiter.length, lineEnd);
				const end =
					kind === "label-separator" && afterClose.trim() !== "" ? lineEnd : closeIndex + delimiter.length;
				return { start: contentStart, end };
			}
			if (kind === "label-only") {
				return closeIndex < lineEnd && /^[ \t]*[—–:.-]/.test(text.slice(closeIndex + delimiter.length, lineEnd))
					? { start: contentStart, end: lineEnd }
					: { start: contentStart, end: closeIndex + delimiter.length };
			}
		}
	}
	if (captionLabelKind(visibleText(line)) === null) return null;
	const closeParagraph = line.indexOf("</p>");
	const end =
		closeParagraph !== -1 && line.slice(0, closeParagraph).includes("<p")
			? lineStart + closeParagraph + "</p>".length
			: lineEnd;
	return { start: contentStart, end };
}

function findCaptionSpans(text: string): TextSpan[] {
	const spans: TextSpan[] = [];
	const paragraphPattern = /<p\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/p>/gi;
	for (const match of text.matchAll(paragraphPattern)) {
		const start = match.index ?? 0;
		const end = start + match[0].length;
		if (captionLabelKind(visibleText(match[0])) !== null) spans.push({ start, end });
	}
	let lineStart = 0;
	while (lineStart <= text.length) {
		const newline = text.indexOf("\n", lineStart);
		const lineEnd = newline === -1 ? text.length : newline;
		const overlapsParagraph = spans.some((span) => lineStart < span.end && lineEnd > span.start);
		if (!overlapsParagraph && lineEnd > lineStart) {
			const span = lineCaptionSpan(text, lineStart, lineEnd);
			if (span !== null) spans.push(span);
		}
		if (newline === -1) break;
		lineStart = newline + 1;
	}
	return spans;
}

function sectionBody(document: string, heading: RegExp): string | null {
	const lines = stripHtmlComments(document).split("\n");
	let start = -1;
	for (let index = 0; index < lines.length; index += 1) {
		if (heading.test(lines[index]!)) {
			start = index + 1;
			break;
		}
	}
	if (start === -1) return null;
	const body: string[] = [];
	for (let index = start; index < lines.length; index += 1) {
		if (/^##[ \t]/.test(lines[index]!)) break;
		body.push(lines[index]!);
	}
	return body.join("\n");
}

/** Blanking HTML comments first keeps template examples out of the section selection. */
export function extractPublicPayload(responseDraft: string): string | null {
	return sectionBody(responseDraft, /^##[ \t]+Public payload[ \t\r]*$/i);
}

/** A blank or placeholder value is not a request, so an untouched template never exempts an interleaved image. */
export function readUserPlacementRequest(responseDraft: string): string | null {
	const metadata = sectionBody(responseDraft, /^##[ \t]+Internal-only metadata\b/i);
	if (metadata === null) return null;
	for (const line of metadata.split("\n")) {
		const match = /^[ \t]*User placement request[ \t]*:[ \t]*(.*?)[ \t\r]*$/.exec(line);
		if (match === null) continue;
		const value = match[1] ?? "";
		if (value === "" || /^<[^<>]*>$/.test(value)) continue;
		return value;
	}
	return null;
}

/**
 * PRE-CLOSE-12: everything after the first image or caption must be only
 * captions, images, tags and whitespace. HTML comments carry template examples
 * that mention image markup, so they are blanked before scanning; an empty or
 * placeholder placement request never exempts an interleaved image.
 */
function checkImagePlacement(publicPayload: string | null, userPlacementRequest: string | null): string[] {
	if (publicPayload === null || userPlacementRequest !== null) return [];
	const text = stripHtmlComments(publicPayload);
	const markers = [...findImageSpans(text), ...findCaptionSpans(text)].sort(
		(left, right) => left.start - right.start || left.end - right.end,
	);
	if (markers.length === 0) return [];
	const first = markers[0]!.start;
	const suffix = text.slice(first);
	const characters = suffix.split("");
	for (const span of markers) {
		const start = Math.max(span.start - first, 0);
		const end = Math.min(span.end - first, characters.length);
		for (let index = start; index < end; index += 1) {
			if (characters[index] !== "\n") characters[index] = " ";
		}
	}
	const leftover = decodeEntities(characters.join("").replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, " "))
		.replace(/[\s\u00a0\u200b-\u200d\ufeff]+/g, " ")
		.trim();
	if (leftover === "") return [];
	const snippet = leftover.length > 80 ? `${leftover.slice(0, 77)}...` : leftover;
	return [`PRE-CLOSE-12: prose appears after an image or caption in ## Public payload: ${snippet}`];
}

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
	else violations.push(...checkImagePlacement(snapshot.responseDraftPublicPayload, snapshot.userPlacementRequest));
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
