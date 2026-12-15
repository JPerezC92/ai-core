/**
 * Unit: the zero-caller cleanup stays in place.
 *
 * Intent source: the dead-code cleanup removes unused entry-point re-exports and
 * an unreferenced reference template. These assertions observe the entry-point
 * module interface and the skill's shipped reference asset.
 */

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import * as scanAttributionEntry from "#scripts/scan_attribution.ts";

const skillRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("zero-caller git-pr-workflow exports and assets", () => {
	it("exposes only the command entry point from the attribution scanner", () => {
		expect(Object.keys(scanAttributionEntry).sort()).toEqual(["main"]);
	});

	it("does not ship the unreferenced attribution snapshot template", () => {
		expect(existsSync(join(skillRoot, "references", "_attribution-snapshot-template.json"))).toBe(false);
		expect(existsSync(join(skillRoot, "references", "_pr-workflow-inputs.md"))).toBe(true);
	});
});
