import { describe, expect, it } from "vitest";

import { ValidatePreClose } from "#scripts/incident_workflow_pkg/application/validate_pre_close.ts";
import { makeSnapshot } from "#tests/support/incident-validator-fixtures.ts";

const FIXED_CLOCK = () => new Date("2026-01-01T00:00:00Z");

function preClose(payload: string, request: string | null = null): string[] {
	return new ValidatePreClose(FIXED_CLOCK).execute(
		makeSnapshot({ responseDraftPublicPayload: payload, userPlacementRequest: request }),
		null,
		null,
		[],
	).violations;
}

const END_IMG = [
	"Hello.",
	"",
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	'<img src="https://example.test/1.png" alt="The order detail">',
	"",
].join("\n");

const END_MARKDOWN = [
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	"![The order detail](https://example.test/1.png)",
	"",
].join("\n");

const END_MARKER = [
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	"{{image1}}",
	"",
].join("\n");

const INTERLEAVED_IMG = [
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	'<img src="https://example.test/1.png" alt="The order detail">',
	"",
	"Prose after the image that should precede the block.",
	"",
].join("\n");

const INTERLEAVED_MARKDOWN = [
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	"![The order detail](https://example.test/1.png)",
	"",
	"Prose after the image that should precede the block.",
	"",
].join("\n");

const INTERLEAVED_MARKER = [
	"The order detail shows the item (ver Imagen1).",
	"",
	"**Imagen1 — The order detail**",
	"{{image1}}",
	"",
	"Prose after the image that should precede the block.",
	"",
].join("\n");

const COLLAPSIBLE = [
	"<details>",
	"  <summary>View the SQL queries used</summary>",
	"  <pre>SELECT 1;</pre>",
	"</details>",
].join("\n");

describe("pre-close image placement", () => {
	it("accepts every image format when the images follow all prose", () => {
		expect(preClose(END_IMG)).toEqual([]);
		expect(preClose(END_MARKDOWN)).toEqual([]);
		expect(preClose(END_MARKER)).toEqual([]);
	});

	it("accepts images after a collapsible query block", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			COLLAPSIBLE,
			"",
			"**Imagen1 — The order detail**",
			'<img src="https://example.test/1.png" alt="The order detail">',
			"",
		].join("\n");
		expect(preClose(payload)).toEqual([]);
	});

	it("rejects prose after an image or caption for every image format", () => {
		for (const payload of [INTERLEAVED_IMG, INTERLEAVED_MARKDOWN, INTERLEAVED_MARKER]) {
			expect(preClose(payload)).toContain(
				"PRE-CLOSE-12: prose appears after an image or caption in ## Public payload: Prose after the image that should precede the block.",
			);
		}
	});

	it("rejects prose between a caption and its image", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			"**Imagen1 — The order detail**",
			"",
			"Prose placed between the caption and its image.",
			"",
			'<img src="https://example.test/1.png" alt="The order detail">',
			"",
		].join("\n");
		expect(preClose(payload)).toContain(
			"PRE-CLOSE-12: prose appears after an image or caption in ## Public payload: Prose placed between the caption and its image.",
		);
	});

	it("rejects a collapsible block placed after an image", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			"**Imagen1 — The order detail**",
			'<img src="https://example.test/1.png" alt="The order detail">',
			"",
			COLLAPSIBLE,
			"",
		].join("\n");
		expect(preClose(payload)).toEqual([
			expect.stringContaining("PRE-CLOSE-12: prose appears after an image or caption in ## Public payload:"),
		]);
	});

	it("accepts the HTML caption and marker layout used by the destination", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			'<p style="margin-bottom: 4px"><b>Imagen1:</b> The order detail<br>{{image1}}</p>',
			"",
		].join("\n");
		expect(preClose(payload)).toEqual([]);
	});

	it("accepts a bold caption label whose separator ends inside the emphasis", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			"**Imagen1:** The order detail",
			'<img src="https://example.test/1.png" alt="The order detail">',
			"",
		].join("\n");
		expect(preClose(payload)).toEqual([]);
	});

	it("ignores HTML comments in the layout check", () => {
		const payload = [
			"The order detail shows the item (ver Imagen1).",
			"",
			'<img src="https://example.test/1.png" alt="The order detail">',
			"",
			"<!-- Template note: the example <img src=example> and more prose do not count. -->",
			"",
		].join("\n");
		expect(preClose(payload)).toEqual([]);
	});

	it("accepts interleaved images when the user placement request has text", () => {
		const request = "The user asked for Imagen1 before the second paragraph.";
		expect(preClose(INTERLEAVED_IMG, request)).toEqual([]);
		expect(preClose(INTERLEAVED_MARKDOWN, request)).toEqual([]);
		expect(preClose(INTERLEAVED_MARKER, request)).toEqual([]);
	});
});
