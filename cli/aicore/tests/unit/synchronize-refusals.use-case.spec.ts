/**
 * Unit: refusals that stop a run before anything is written.
 *
 * One behavioral concern — every pre-write precondition reports a typed failure
 * and runs no operation (contract T2, T3; refusal is a returned value).
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MockProxy } from "vitest-mock-extended";

import { SynchronizeDestination } from "#application/synchronize-destination.ts";
import type { FilesystemProbe } from "#domain/ports/filesystem-probe.ts";
import type { SelectionStore } from "#domain/ports/selection-store.ts";
import {
	BINDINGS_PATH,
	CHECKOUT_ROOT,
	DESTINATION_PATH,
	makeFilesystem,
	makeOperations,
	makeSavedSelection,
	makeSelections,
	type OperationDoubles,
} from "#support/aicore-cli.factory.ts";

function operation(options: {
	operations: OperationDoubles;
	files?: MockProxy<FilesystemProbe>;
	selections?: MockProxy<SelectionStore>;
	/** Omitted means "use the valid default revision"; pass `null` to omit it. */
}) {
	return new SynchronizeDestination({
		checkoutRoot: CHECKOUT_ROOT,
		...options.operations,
		files: options.files ?? makeFilesystem({ directories: [DESTINATION_PATH] }),
		selections: options.selections ?? makeSelections(),
	});
}

/** No operation was run: a refusal writes nothing and asks no operation anything. */
function expectNoOperationRun(operations: OperationDoubles): void {
	expect(operations.check.execute).not.toHaveBeenCalled();
	expect(operations.synchronize.execute).not.toHaveBeenCalled();
}

describe("pre-write refusals", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("an unknown editor is refused by name and runs no operation", async () => {
		const operations = makeOperations();
		const result = await operation({ operations }).execute({
			target: DESTINATION_PATH,
			editor: "vim",
		});

		expect(!result.ok).toBeTruthy();
		expect(result.ok ? "" : result.failure.code).toBe("unsupported-editor");
		expect(result.ok ? "" : result.failure.message).toMatch(/unknown editor "vim"/);
		expectNoOperationRun(operations);
	});

	test("a destination that is not a directory is refused", async () => {
		const operations = makeOperations();
		const result = await operation({ operations, files: makeFilesystem() }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
		});

		expect(!result.ok).toBeTruthy();
		expect(result.ok ? "" : result.failure.code).toBe("invalid-destination");
		expectNoOperationRun(operations);
	});

	// Source: the rule that the AICore checkout is read-only to synchronization.
	test.each([CHECKOUT_ROOT, `${CHECKOUT_ROOT}/nested/project`])(
		"a destination at or inside the checkout is refused: %s",
		async (destination) => {
			const operations = makeOperations();
			const result = await operation({
				operations,
				files: makeFilesystem({ directories: [destination] }),
			}).execute({ target: destination, editor: "opencode" });

			expect(result.ok ? "" : result.failure.code).toBe("invalid-destination");
			expect(result.ok ? "" : result.failure.message).toContain("inside the AICore checkout");
			expectNoOperationRun(operations);
		},
	);

	test("a destination that only shares the checkout's name prefix is accepted", async () => {
		const destination = `${CHECKOUT_ROOT}-two`;
		const operations = makeOperations();
		const result = await operation({
			operations,
			files: makeFilesystem({ directories: [destination] }),
		}).execute({ target: destination, editor: "opencode" });

		expect(result.ok).toBe(true);
		expect(operations.synchronize.execute).toHaveBeenCalledOnce();
	});

	test("a bound destination without a recorded editor is never inferred", async () => {
		const operations = makeOperations();
		const result = await operation({
			operations,
			files: makeFilesystem({
				directories: [DESTINATION_PATH],
				files: [BINDINGS_PATH],
			}),
		}).execute({ target: DESTINATION_PATH, editor: undefined });

		expect(!result.ok).toBeTruthy();
		expect(result.ok ? "" : result.failure.code).toBe("unknown-editor");
		expectNoOperationRun(operations);
	});

	test("switching destination without an editor is refused", async () => {
		const operations = makeOperations();
		const result = await operation({
			operations,
			selections: makeSelections(makeSavedSelection({ target: "G:/projects/old" })),
		}).execute({ target: DESTINATION_PATH, editor: undefined });

		expect(!result.ok).toBeTruthy();
		expect(result.ok ? "" : result.failure.code).toBe("unknown-editor");
		expectNoOperationRun(operations);
	});

	test("no target and no saved selection is refused", async () => {
		const operations = makeOperations();
		const result = await operation({
			operations,
			selections: makeSelections(),
		}).execute({ target: undefined, editor: "opencode" });

		expect(!result.ok).toBeTruthy();
		expect(result.ok ? "" : result.failure.code).toBe("unavailable-configuration");
		expect(result.ok ? "" : result.failure.message).toMatch(/no destination selected/);
		expectNoOperationRun(operations);
	});
});
