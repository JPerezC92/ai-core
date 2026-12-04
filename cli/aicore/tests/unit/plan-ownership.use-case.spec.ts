/**
 * Unit: classifying a run's paths against the desired distribution.
 *
 * The probe observes existence only; the operation supplies the three facts to
 * the lifecycle table. Each case states one row's outcome plus the collision
 * aggregation the run blocks on.
 */

import { describe, expect, test } from "vitest";

import { PlanOwnership } from "#application/synchronization/plan-ownership.ts";

const ROOT = "/destination";

/** Build a classification over a fixed set of existing absolute paths. */
function plan(input: { managed: readonly string[]; desired: readonly string[]; existing: readonly string[] }) {
	const existing = new Set(input.existing);
	const operation = new PlanOwnership({
		probe: {
			join: (root, path) => `${root}/${path}`,
			exists: async (path) => existing.has(path),
		},
	});
	return operation.execute({ destinationRoot: ROOT, managed: input.managed, desired: input.desired });
}

describe("classifying a run's ownership", () => {
	test("a managed desired path present on disk is updated and an absent one is created", async () => {
		const classified = await plan({
			managed: ["a.md", "b.md"],
			desired: ["a.md", "b.md"],
			existing: [`${ROOT}/a.md`],
		});

		expect(classified.map((entry) => [entry.path, entry.operation])).toEqual([
			["a.md", "update"],
			["b.md", "create"],
		]);
	});

	test("a managed path that left the distribution is deleted, and an absent one is left alone", async () => {
		const classified = await plan({
			managed: ["gone.md", "absent.md"],
			desired: [],
			existing: [`${ROOT}/gone.md`],
		});

		expect(classified.map((entry) => [entry.path, entry.operation])).toEqual([
			["absent.md", "none"],
			["gone.md", "delete"],
		]);
	});

	test("a desired path the inventory does not own and that exists is a collision", async () => {
		const classified = await plan({
			managed: [],
			desired: ["occupied.md", "free.md"],
			existing: [`${ROOT}/occupied.md`],
		});

		expect(classified).toEqual([
			{ path: "free.md", managed: false, desired: true, exists: false, operation: "create" },
			{ path: "occupied.md", managed: false, desired: true, exists: true, operation: "collision" },
		]);
	});

	test("a path in neither inventory is never probed into the run", async () => {
		const classified = await plan({ managed: [], desired: [], existing: [] });

		expect(classified).toEqual([]);
	});

	test("the probe joins every path against the destination root", async () => {
		const probed: string[] = [];
		const operation = new PlanOwnership({
			probe: {
				join: (root, path) => `${root}/${path}`,
				exists: async (path) => {
					probed.push(path);
					return false;
				},
			},
		});

		await operation.execute({ destinationRoot: ROOT, managed: [], desired: ["deep/path.md"] });

		expect(probed).toEqual([`${ROOT}/deep/path.md`]);
	});
});
