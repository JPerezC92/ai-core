/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes the finding sort key whose
 * ordering the check use case owns itself. This assertion observes the domain
 * module interface so the unused export cannot quietly return.
 */

import { describe, expect, it } from "vitest";

import * as models from "#scripts/markdown_text_pkg/domain/models.ts";

describe("zero-caller markdown-text exports", () => {
	it("keeps the unused finding sort key removed", () => {
		expect("findingSortKey" in models).toBe(false);
	});
});
