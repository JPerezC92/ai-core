/**
 * End to end: usage surface.
 *
 * One behavioral concern — the wrapper's own argument handling and help text.
 */

import { afterEach, describe, expect, test } from "vitest";

import { createFixture, invoke, type Fixture } from "#support/aicore-cli.e2e-harness.ts";

let fixture: Fixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

describe("usage surface", () => {
	test("an unknown option is reported, not silently ignored", async () => {
		const created = await createFixture();
		fixture = created;

		const result = await invoke(["sync", "--dest", created.destination], created);

		expect(result.status).toBe(2);
		expect(result.stderr).toMatch(/unrecognized option "--dest"/);
	});

	test("help is available without configuration", async () => {
		const created = await createFixture();
		fixture = created;

		const result = await invoke(["--help"], created);

		expect(result.status).toBe(0);
		expect(result.stdout).toMatch(/pnpm aicore sync/);
		expect(result.stdout).toMatch(/never runs Git/);
	});
});

describe("usage refusals", () => {
	test.each([
		{ name: "no arguments print help", args: [], status: 0, stream: "stdout", text: /pnpm aicore sync/ },
		{
			name: "a sync with no destination and no saved selection is refused",
			args: ["sync"],
			status: 2,
			stream: "stderr",
			text: /no destination selected/,
		},
		{
			name: "an option without a value is refused",
			args: ["sync", "--target"],
			status: 2,
			stream: "stderr",
			text: /option "--target" requires a value/,
		},
		{
			name: "a repeated option is refused",
			args: ["sync", "--target", "a", "--target", "b"],
			status: 2,
			stream: "stderr",
			text: /option "--target" was supplied more than once/,
		},
		{
			name: "an unknown command names the known ones",
			args: ["deploy"],
			status: 2,
			stream: "stderr",
			text: /unknown command "deploy".*check, apply, init/,
		},
	] as const)("$name", async ({ args, status, stream, text }) => {
		const created = await createFixture();
		fixture = created;

		const result = await invoke(args, created);

		expect(result.status, result.stderr).toBe(status);
		expect(result[stream]).toMatch(text);
	});
});
