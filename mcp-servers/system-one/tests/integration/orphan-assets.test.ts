/**
 * Integration: the removed orphan assets stay absent.
 *
 * Intent source: the dead-code cleanup removes the unused profile versions and
 * unreferenced screenshot fixture. These assertions read the package's own
 * files so the remaining shipped profile and referenced image stay in place.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "vitest";

const packageRoot = fileURLToPath(new URL("../../", import.meta.url));

test("unreferenced profiles and screenshot are absent while the referenced assets remain", () => {
	for (const name of ["odd-evidence-v1.json", "odd-evidence-v2.json", "odd-evidence-v3.json"]) {
		expect(existsSync(join(packageRoot, "profiles", name)), name).toBe(false);
	}
	expect(existsSync(join(packageRoot, "profiles", "odd-evidence-v4.json"))).toBe(true);
	expect(existsSync(join(packageRoot, "evals", "fixtures", "screenshot.png"))).toBe(false);
	expect(existsSync(join(packageRoot, "evals", "fixtures", "screenshot-small.png"))).toBe(true);
});
