/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes an unreferenced reference
 * template. This assertion observes the skill's shipped reference assets.
 */

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("zero-caller git-pr-workflow assets", () => {
	it("does not ship the unreferenced attribution snapshot template", () => {
		expect(existsSync(join(skillRoot, "references", "_attribution-snapshot-template.json"))).toBe(false);
		expect(existsSync(join(skillRoot, "references", "_pr-workflow-inputs.md"))).toBe(true);
	});
});
