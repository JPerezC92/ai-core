/** The step documents of an analysis: which exist, which sections they carry and which tokens stay unfilled. */

export const STEP = { identify: "identify", investigate: "investigate", synthesize: "synthesize" } as const;

export type StepName = (typeof STEP)[keyof typeof STEP];

export const STEP_NAMES: readonly StepName[] = [STEP.identify, STEP.investigate, STEP.synthesize];
export const STEP_FILES = ["01-identify.md", "02-investigate.md", "03-synthesize.md"] as const;
export const STATE_FILE = "state.md";
export const REQUIRED_ANALYSIS_FILES = [STATE_FILE, ...STEP_FILES];

export function checkStepFilesExist(
	contents: Readonly<Record<string, string>>,
	analysisDir: string,
	currentRank?: number,
): { violations: string[]; warnings: string[] } {
	const violations: string[] = [];
	const warnings: string[] = [];
	const highest = STEP_FILES.reduce((rank, name, index) => (Object.hasOwn(contents, name) ? index + 1 : rank), 0);
	for (const [index, name] of STEP_FILES.entries()) {
		if (Object.hasOwn(contents, name)) continue;
		const rank = index + 1;
		if (rank <= (currentRank ?? highest)) violations.push(`MISSING-STEP: ${name} not found in ${analysisDir}`);
		else {
			const detail =
				currentRank === undefined
					? `highest written rank: ${String(highest).padStart(2, "0")}`
					: `current step rank: ${String(currentRank).padStart(2, "0")}`;
			warnings.push(`INCOMPLETE-ANALYSIS: ${name} not yet written (${detail})`);
		}
	}
	return { violations, warnings };
}

const persistentTokens = new Set([
	"<now>",
	"<calculated>",
	"<ID>",
	"<SYSTEM>",
	"<timestamp>",
	"<sidecar-parent-dir>",
	"<sidecar-path>",
	"<python>",
]);

/** A violation for every required section or label a step document lacks. */
export function checkStepSections(content: string, filename: string): string[] {
	const headings = new Set<string>();
	const labels = new Set<string>();
	for (const line of content.split(/\r\n|\n|\r/)) {
		const heading = /^##\s+(.+)$/.exec(line);
		if (heading?.[1] !== undefined) headings.add(heading[1].trim());
		const label = /^>\s+\*\*(\w[\w\s-]*):\*\*/.exec(line);
		if (label?.[1] !== undefined) labels.add(label[1].trim());
	}
	const missing: string[] = [];
	for (const heading of ["Steps", "Output", "Gate", "Abort conditions"]) {
		if (!headings.has(heading)) missing.push(`## ${heading}`);
	}
	for (const label of ["Owner", "Pre", "Reads", "Writes"]) {
		if (!labels.has(label)) missing.push(`**${label}:**`);
	}
	return missing.map((item) => `MISSING-SECTION: ${filename} is missing ${item}`);
}

/** A violation for every fill token left in a document outside its comments. */
export function checkFillTokens(content: string, filename: string): string[] {
	const withoutComments = content.replace(/<!--[\s\S]*?-->/g, "");
	return (withoutComments.match(/<[^>]+>/g) ?? [])
		.filter((token) => !persistentTokens.has(token))
		.map((token) => `UNFILLED-TOKEN: ${token} in ${filename}`);
}
