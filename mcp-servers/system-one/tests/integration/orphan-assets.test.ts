/**
 * Integration: the removed orphan profile versions stay absent.
 *
 * Intent source: the dead-code cleanup removes only the unused profile
 * versions; the shipped profile and fixture images named by documentation or
 * evals remain in place.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "vitest";

const packageRoot = fileURLToPath(new URL("../../", import.meta.url));

test("unreferenced profile versions are absent while the documented assets remain", () => {
	for (const name of ["odd-evidence-v1.json", "odd-evidence-v2.json", "odd-evidence-v3.json"]) {
		expect(existsSync(join(packageRoot, "profiles", name)), name).toBe(false);
	}
	expect(existsSync(join(packageRoot, "profiles", "odd-evidence-v4.json"))).toBe(true);
	expect(existsSync(join(packageRoot, "evals", "fixtures", "screenshot.png"))).toBe(true);
	expect(existsSync(join(packageRoot, "evals", "fixtures", "screenshot-small.png"))).toBe(true);
});
