/**
 * Unit: the synchronization lifecycle table.
 *
 * Seven combinations decide one path's operation. The cases are the contract's
 * own table, so each row is asserted directly and the collision aggregation is
 * asserted separately.
 */

import { describe, expect, test } from "vitest";

import { blocksDistribution, classifyPaths, lifecyclePaths, operationFor } from "#domain/synchronization/lifecycle.ts";

describe("the synchronization lifecycle", () => {
	test("a managed and desired path that exists is updated", () => {
		expect(operationFor({ managed: true, desired: true, exists: true })).toBe("update");
	});

	test("a managed and desired path that is absent is recreated", () => {
		expect(operationFor({ managed: true, desired: true, exists: false })).toBe("create");
	});

	test("a managed path that leaves the distribution and exists is deleted", () => {
		expect(operationFor({ managed: true, desired: false, exists: true })).toBe("delete");
	});

	test("a managed path that leaves the distribution and is already absent needs no operation", () => {
		expect(operationFor({ managed: true, desired: false, exists: false })).toBe("none");
	});

	test("an unmanaged desired path that is absent is created", () => {
		expect(operationFor({ managed: false, desired: true, exists: false })).toBe("create");
	});

	test("an unmanaged desired path that exists is an ownership collision", () => {
		expect(operationFor({ managed: false, desired: true, exists: true })).toBe("collision");
	});

	test("a path in neither inventory is ignored whatever the disk holds", () => {
		expect(operationFor({ managed: false, desired: false, exists: true })).toBe("ignore");
		expect(operationFor({ managed: false, desired: false, exists: false })).toBe("ignore");
	});
});

describe("classifying a run's paths", () => {
	test("every path keeps its identity and receives its operation in the supplied order", () => {
		const classified = classifyPaths([
			{ path: "a.md", managed: true, desired: true, exists: true },
			{ path: "b.md", managed: false, desired: true, exists: false },
			{ path: "c.md", managed: true, desired: false, exists: true },
		]);

		expect(classified.map((entry) => entry.path)).toEqual(["a.md", "b.md", "c.md"]);
		expect(classified.map((entry) => entry.operation)).toEqual(["update", "create", "delete"]);
	});

	test("one collision blocks the distribution and an empty set does not", () => {
		const colliding = classifyPaths([
			{ path: "a.md", managed: false, desired: true, exists: true },
			{ path: "b.md", managed: false, desired: true, exists: true },
		]);
		expect(blocksDistribution(colliding)).toBe(true);
		expect(colliding.filter((entry) => entry.operation === "collision")).toHaveLength(2);

		expect(blocksDistribution([])).toBe(false);
		expect(blocksDistribution(classifyPaths([{ path: "a.md", managed: true, desired: true, exists: true }]))).toBe(
			false,
		);
	});
});

describe("the paths a run considers", () => {
	test("the union is deduplicated, sorted and contains a path either side claims", () => {
		expect(lifecyclePaths(["b.md", "a.md"], ["a.md", "c.md"])).toEqual(["a.md", "b.md", "c.md"]);
	});

	test("an empty side contributes nothing and an empty run considers no path", () => {
		expect(lifecyclePaths([], ["a.md"])).toEqual(["a.md"]);
		expect(lifecyclePaths(["a.md"], [])).toEqual(["a.md"]);
		expect(lifecyclePaths([], [])).toEqual([]);
	});
});
