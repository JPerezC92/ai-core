/** Mapping from the text `opencode models` prints to domain models. */

import type { CatalogParseResult, Model, ParseIssue } from "#scripts/op_model_lookup/domain/catalog.ts";

const SELECTOR = /^([A-Za-z0-9][A-Za-z0-9_+.-]*)\/(\S+)$/;

/**
 * Parse `opencode models` selector lines into models plus per-line issues.
 *
 * Each non-blank line that is a `provider/model` selector becomes a model whose
 * name is its model id and whose in/out costs are 0; every other non-blank line
 * is skipped and recorded as an `unrecognized_line` issue.
 */
export function parseRecords(stdout: string): CatalogParseResult {
	const models: Model[] = [];
	const issues: ParseIssue[] = [];
	for (const rawLine of stdout.split(/\r\n|\n|\r/)) {
		const line = rawLine.trim();
		if (line === "") continue;
		const match = SELECTOR.exec(line);
		if (match === null) {
			issues.push({ code: "unrecognized_line", message: `${line}: not a provider/model selector` });
			continue;
		}
		models.push({
			config: line,
			id: match[2]!,
			provider: match[1]!,
			name: match[2]!,
			costIn: 0,
			costOut: 0,
		});
	}
	return { models, issues };
}
