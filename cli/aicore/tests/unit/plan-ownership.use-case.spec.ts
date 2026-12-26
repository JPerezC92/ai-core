/**
 * Unit: classifying a run's paths against the desired distribution.
 *
 * The probe observes existence only; the operation supplies the three facts to
 * the lifecycle table. Each case states one row of that table, then the set of
 * paths a run considers.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { PlanOwnership } from "#application/synchronization/plan-ownership.ts";
import { makeOwnershipProbe, SYNCHRONIZATION_DESTINATION_ROOT as ROOT } from "#support/synchronization.factory.ts";

/** Classify over a tree holding exactly the named destination paths. */
function classify(input: { managed?: readonly string[]; desired?: readonly string[]; existing?: readonly string[] }) {
	const probe = makeOwnershipProbe((input.existing ?? []).map((path) => `${ROOT}/${path}`));
	return new PlanOwnership({ probe }).execute({
		destinationRoot: ROOT,
		managed: input.managed ?? [],
		desired: input.desired ?? [],
	});
}

describe("the synchronization lifecycle", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test.each([
		{ row: "managed, desired and present", managed: true, desired: true, exists: true, operation: "update" },
		{ row: "managed, desired and absent", managed: true, desired: true, exists: false, operation: "create" },
		{ row: "managed, withdrawn and present", managed: true, desired: false, exists: true, operation: "delete" },
		{ row: "managed, withdrawn and absent", managed: true, desired: false, exists: false, operation: "none" },
		{ row: "unmanaged, desired and absent", managed: false, desired: true, exists: false, operation: "create" },
		{ row: "unmanaged, desired and present", managed: false, desired: true, exists: true, operation: "collision" },
	])("a path $row is classified $operation", async ({ managed, desired, exists, operation }) => {
		const classified = await classify({
			managed: managed ? ["a.md"] : [],
			desired: desired ? ["a.md"] : [],
			existing: exists ? ["a.md"] : [],
		});

		expect(classified).toEqual([{ path: "a.md", managed, desired, exists, operation }]);
	});
});

describe("the paths a run considers", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("the union of both inventories is classified once per path, in sorted order", async () => {
		const classified = await classify({ managed: ["b.md", "a.md"], desired: ["c.md", "a.md"] });

		expect(classified.map((entry) => entry.path)).toEqual(["a.md", "b.md", "c.md"]);
	});

	test("a path in neither inventory is never probed into the run", async () => {
		expect(await classify({ existing: ["stray.md"] })).toEqual([]);
	});

	test("the probe joins every path against the destination root", async () => {
		const probe = makeOwnershipProbe();

		await new PlanOwnership({ probe }).execute({ destinationRoot: ROOT, managed: [], desired: ["deep/path.md"] });

		expect(probe.exists.mock.calls).toEqual([[`${ROOT}/deep/path.md`]]);
	});
});
