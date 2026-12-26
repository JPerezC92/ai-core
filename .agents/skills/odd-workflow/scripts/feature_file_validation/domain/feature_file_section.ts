export function section(lines: readonly string[], heading: string): string[] {
	const start = lines.findIndex((line) => line.trim() === heading);
	if (start < 0) return [];
	let end = lines.length;
	for (let index = start + 1; index < lines.length; index += 1) {
		if (lines[index]!.startsWith("## ")) {
			end = index;
			break;
		}
	}
	return lines.slice(start + 1, end);
}
