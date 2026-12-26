/**
 * Format a diagnostic value as a quoted literal.
 *
 * Single quotes are the default. The value is wrapped in double quotes only
 * when it contains a single quote and no double quote. Backslashes, the
 * chosen delimiter and control characters are escaped; every other character
 * stays literal.
 */
export function quoteDiagnosticValue(value: string): string {
	const delimiter = value.includes("'") && !value.includes('"') ? '"' : "'";
	let rendered = "";
	for (const character of value) {
		if (character === "\\") {
			rendered += "\\\\";
			continue;
		}
		if (character === delimiter) {
			rendered += `\\${delimiter}`;
			continue;
		}
		if (character === "\n") {
			rendered += "\\n";
			continue;
		}
		if (character === "\r") {
			rendered += "\\r";
			continue;
		}
		if (character === "\t") {
			rendered += "\\t";
			continue;
		}
		const codePoint = character.codePointAt(0) ?? 0;
		if (codePoint < 0x20 || codePoint === 0x7f) {
			rendered += `\\x${codePoint.toString(16).padStart(2, "0")}`;
			continue;
		}
		rendered += character;
	}
	return `${delimiter}${rendered}${delimiter}`;
}
