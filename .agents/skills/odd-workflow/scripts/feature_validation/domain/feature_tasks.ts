/** The `## Specs` and `## Tasks` entries of a feature record. */

const SPEC_RE = /^- (?:\*\*)?S\p{Nd}+ — .+(?:\*\*)?$/u;
const TASK_RE =
	/^- T\p{Nd}+ \| S\p{Nd}+(?:, S\p{Nd}+)* \| .+ \| (?<status>open|in progress|done) \| commit: (?<commit>.*)$/u;
const COMMIT_RE = /^[0-9a-fA-F]{7,64}$/u;

/**
 * Groups the `## Specs` section into entries.
 *
 * An entry begins at a top-level bullet and owns the indented lines that follow it,
 * so a specification may carry its heading, its verbatim requirement quotation and
 * its acceptance criteria as separate readable lines without becoming several
 * entries.
 */
function specSectionBlocks(specLines: readonly string[]): string[][] {
	const blocks: string[][] = [];
	for (const line of specLines) {
		if (line.startsWith("- ")) {
			blocks.push([line]);
			continue;
		}
		if (blocks.length > 0 && line.trim().length > 0) {
			blocks[blocks.length - 1]!.push(line);
		}
	}
	return blocks;
}

export function specFindings(specs: readonly string[]): string[] {
	const findings: string[] = [];
	const specBlocks = specSectionBlocks(specs);
	if (specBlocks.length === 0) {
		findings.push("Specs needs at least one '- S# — ...' entry");
	}
	for (const block of specBlocks) {
		const heading = block[0]!;
		if (!SPEC_RE.test(heading)) {
			findings.push(`Specs entry must match '- S# — ...': ${heading.trim()}`);
		}
	}

	return findings;
}

function taskEntries(tasks: readonly string[]): string[] {
	return tasks.filter((line) => line.startsWith("- "));
}

/** The task entries' own findings; `claimsClosure` holds a closed, completed record to finished tasks. */
export function taskFindings(tasks: readonly string[], claimsClosure: boolean): string[] {
	const findings: string[] = [];
	const entries = taskEntries(tasks);
	if (entries.length === 0) {
		findings.push("Tasks needs at least one '- T# | S# | ... | status | commit: ...' entry");
	}
	for (const line of entries) {
		if (!TASK_RE.test(line)) {
			findings.push(
				`Tasks entry must match '- T# | S# | ... | open|in progress|done | commit: ...': ${line.trim()}`,
			);
		}
	}

	for (const line of entries) {
		const match = TASK_RE.exec(line);
		if (match === null) continue;
		const status = match.groups?.status;
		const commit = match.groups?.commit?.trim() ?? "";
		const hasCommitReference = COMMIT_RE.test(commit);
		if (!commit) findings.push(`task commit must not be blank: ${line.trim()}`);
		if (status === "done" && !hasCommitReference) {
			findings.push(`done task must have a 7-64 character hexadecimal commit identifier: ${line.trim()}`);
		} else if (commit !== "pending" && !hasCommitReference) {
			findings.push(
				`task commit must be 'pending' or a 7-64 character hexadecimal commit identifier: ${line.trim()}`,
			);
		}
		if (claimsClosure) {
			if (status !== "done") findings.push(`closed feature has a ${status} task: ${line.trim()}`);
			if (status !== "done" && !hasCommitReference) {
				findings.push(
					`closed feature task must have a 7-64 character hexadecimal commit identifier: ${line.trim()}`,
				);
			}
		}
	}

	return findings;
}

/** Whether there is at least one task and every task entry is well formed and done. */
export function everyTaskIsDone(tasks: readonly string[]): boolean {
	const entries = taskEntries(tasks);
	return entries.length > 0 && entries.every((line) => TASK_RE.exec(line)?.groups?.status === "done");
}
