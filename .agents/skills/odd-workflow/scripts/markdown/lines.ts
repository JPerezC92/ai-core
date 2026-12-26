/** Line-level reading of a Markdown record. */

// Deliberate: the validator must treat every Unicode line terminator as a break.
// oxlint-disable-next-line no-control-regex
const LINE_BREAK_RE = /\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/u;
// oxlint-disable-next-line no-control-regex
const LINE_BREAK_AT_END_RE = /(?:\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029])$/u;

const CODE_SPAN_RE = /`[^`]*`/gu;

export function splitLines(text: string): string[] {
	if (text.length === 0) return [];
	const lines = text.split(LINE_BREAK_RE);
	if (LINE_BREAK_AT_END_RE.test(text)) lines.pop();
	return lines;
}

/** A line without its inline code spans, whose content is never record text. */
export function stripCode(line: string): string {
	return line.replace(CODE_SPAN_RE, "");
}
