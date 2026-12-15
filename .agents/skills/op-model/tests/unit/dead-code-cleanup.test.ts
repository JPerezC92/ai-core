/**
 * Unit: the grouped listing renders only what the catalog supplies.
 *
 * Intent source: the dead-code cleanup removes the unreachable name and cost
 * annotations from the grouped renderer, because the catalog parser always
 * supplies the model id as its name and zero costs. This observes the renderer
 * interface directly.
 */

import { describe, expect, it } from "vitest";

import { renderSelection } from "#scripts/op_model_lookup/infrastructure/cli.ts";
import { create } from "#tests/support/model.factory.ts";

describe("grouped model listing", () => {
	it("renders each model by its selector alone", () => {
		const selection = [
			create({
				config: "openai/gpt",
				id: "gpt",
				provider: "openai",
				name: "GPT Human",
				costIn: 1.5,
				costOut: 2,
			}),
		];

		expect(renderSelection(selection, "")).toBe("## openai\n  openai/gpt\n\n");
	});
});
