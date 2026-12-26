/**
 * Unit: persisting an explicit selection.
 *
 * One behavioral concern — an explicitly stated destination or editor is
 * recorded for later runs, and the recorded value is the resolved destination.
 */

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MockProxy } from "vitest-mock-extended";

import { SynchronizeDestination } from "#application/synchronize-destination.ts";
import type { SelectionStore } from "#domain/ports/selection-store.ts";
import {
	BINDINGS_PATH,
	CHECKOUT_ROOT,
	DESTINATION_PATH,
	makeFilesystem,
	makeOperations,
	makeOutcomeRefused,
	makeSavedSelection,
	makeSelections,
	type OperationDoubles,
} from "#support/aicore-cli.factory.ts";

function operation(options: { operations: OperationDoubles; selections: MockProxy<SelectionStore> }) {
	return new SynchronizeDestination({
		checkoutRoot: CHECKOUT_ROOT,
		...options.operations,
		files: makeFilesystem({
			directories: [DESTINATION_PATH],
			files: [BINDINGS_PATH],
		}),
		selections: options.selections,
	});
}

describe("selection persistence", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("an explicit target is recorded against the resolved destination", async () => {
		const selections = makeSelections(makeSavedSelection({ target: "G:/projects/old" }));
		await operation({ operations: makeOperations(), selections }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
		});

		expect(selections.write).toHaveBeenCalledWith({
			target: DESTINATION_PATH,
			editor: "opencode",
		});
	});

	test("an explicit editor alone is recorded for the current destination", async () => {
		const selections = makeSelections(makeSavedSelection());
		await operation({ operations: makeOperations(), selections }).execute({
			target: undefined,
			editor: "opencode",
		});

		expect(selections.write).toHaveBeenCalledWith({
			target: DESTINATION_PATH,
			editor: "opencode",
		});
	});

	test("a failed write records no selection", async () => {
		const selections = makeSelections();
		const operations = makeOperations();
		operations.synchronize.execute.mockResolvedValueOnce(makeOutcomeRefused());

		await operation({ operations, selections }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
		});

		expect(selections.write).not.toHaveBeenCalled();
	});
});

describe("the unit selection of a sync run", () => {
	test("a named unit reaches the distribution and the verification", async () => {
		const operations = makeOperations();
		await operation({ operations, selections: makeSelections(makeSavedSelection()) }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
			units: ["development"],
		});

		expect(operations.synchronize.execute).toHaveBeenCalledWith(
			expect.objectContaining({ units: ["development"] }),
		);
		expect(operations.check.execute).toHaveBeenCalledWith(expect.objectContaining({ units: ["development"] }));
	});

	test("units named more than once travel once each, in the order given", async () => {
		const operations = makeOperations();
		await operation({ operations, selections: makeSelections(makeSavedSelection()) }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
			units: ["incident", "development", "incident"],
		});

		expect(operations.synchronize.execute).toHaveBeenCalledWith(
			expect.objectContaining({ units: ["incident", "development"] }),
		);
	});

	test("the baseline cannot be selected, because it always travels", async () => {
		const operations = makeOperations();
		const result = await operation({ operations, selections: makeSelections(makeSavedSelection()) }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
			units: ["baseline"],
		});

		expect(result.ok ? "" : result.failure.message).toMatch(/"baseline" is not selectable/);
		expect(result.ok ? "" : result.failure.message).toMatch(/development, incident/);
		expect(operations.synchronize.execute).not.toHaveBeenCalled();
	});

	test("a unit the build does not offer is refused before either operation starts", async () => {
		const operations = makeOperations();
		const result = await operation({ operations, selections: makeSelections(makeSavedSelection()) }).execute({
			target: DESTINATION_PATH,
			editor: "opencode",
			units: ["operations"],
		});

		expect(result.ok).toBe(false);
		expect(result.ok ? "" : result.failure.message).toMatch(/unknown unit "operations"/);
		expect(result.ok ? "" : result.failure.message).toMatch(/development, incident/);
		expect(operations.synchronize.execute).not.toHaveBeenCalled();
		expect(operations.check.execute).not.toHaveBeenCalled();
	});
});
