/**
 * Unit: the invocation parser.
 *
 * One behavioral concern — turning an argument vector into a typed invocation
 * (contract T2: the approved parser/loader unit target).
 */

import { beforeEach, describe, expect, test, vi } from "vitest";

import { parseInvocation, resolveUnits } from "#domain/rules/invocation.ts";

describe("parseInvocation", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("no arguments asks for help", () => {
		const parsed = parseInvocation([]);
		expect(parsed).toEqual({ ok: true, value: { kind: "help" } });
	});

	test("sync with no options yields an unset sync invocation", () => {
		const parsed = parseInvocation(["sync"]);
		expect(parsed.ok).toBeTruthy();
		expect(parsed.ok && parsed.value.kind).toBe("sync");
		if (parsed.ok && parsed.value.kind === "sync") {
			expect(parsed.value.target).toBe(undefined);
			expect(parsed.value.editor).toBe(undefined);
		}
	});

	test("sync collects target and editor", () => {
		const parsed = parseInvocation(["sync", "--target", "../project", "--editor", "opencode"]);
		expect(parsed).toEqual({
			ok: true,
			value: {
				kind: "sync",
				target: "../project",
				editor: "opencode",
				units: [],
				help: false,
			},
		});
	});

	test("sync rejects an unknown option", () => {
		const parsed = parseInvocation(["sync", "--dest", "x"]);
		expect(!parsed.ok).toBeTruthy();
		expect(parsed.ok ? "" : parsed.failure.message).toMatch(/unrecognized option "--dest"/);
	});

	test("sync rejects the removed revision option", () => {
		const parsed = parseInvocation(["sync", "--source-revision", "0123456789abcdef0123456789abcdef01234567"]);
		expect(!parsed.ok).toBeTruthy();
		expect(parsed.ok ? "" : parsed.failure.message).toMatch(/unrecognized option "--source-revision"/);
	});

	test("sync rejects an option without a value", () => {
		const parsed = parseInvocation(["sync", "--target"]);
		expect(!parsed.ok).toBeTruthy();
		expect(parsed.ok ? "" : parsed.failure.message).toMatch(/requires a value/);
	});

	test("sync rejects a repeated option", () => {
		const parsed = parseInvocation(["sync", "--target", "a", "--target", "b"]);
		expect(!parsed.ok).toBeTruthy();
		expect(parsed.ok ? "" : parsed.failure.message).toMatch(/more than once/);
	});

	test("sync collects every --unit value and keeps repeats", () => {
		const parsed = parseInvocation([
			"sync",
			"--unit",
			"development",
			"--unit",
			"incident",
			"--unit",
			"development",
		]);
		expect(parsed).toEqual({
			ok: true,
			value: {
				kind: "sync",
				units: ["development", "incident", "development"],
				help: false,
			},
		});
	});

	test("advanced commands forward arguments untouched", () => {
		const parsed = parseInvocation(["check", "--source", ".", "--destination", "../d"]);
		expect(parsed).toEqual({
			ok: true,
			value: {
				kind: "advanced",
				command: "check",
				passthrough: ["--source", ".", "--destination", "../d"],
				help: false,
			},
		});
	});

	test("resolveUnits answers undefined for no selection", () => {
		expect(resolveUnits([])).toEqual({ ok: true, value: undefined });
	});

	test("resolveUnits keeps the selectable units in the order given, once each", () => {
		expect(resolveUnits(["incident", "development", "incident"])).toEqual({
			ok: true,
			value: ["incident", "development"],
		});
	});

	test("resolveUnits refuses the baseline, which always travels", () => {
		const resolved = resolveUnits(["baseline"]);
		expect(!resolved.ok).toBeTruthy();
		const message = resolved.ok ? "" : resolved.failure.message;
		expect(message).toMatch(/"baseline" is not selectable/);
		expect(message).toMatch(/development, incident/);
	});

	test("resolveUnits refuses an unknown unit and names the valid ones", () => {
		const resolved = resolveUnits(["operations"]);
		expect(!resolved.ok).toBeTruthy();
		const message = resolved.ok ? "" : resolved.failure.message;
		expect(message).toMatch(/unknown unit "operations"/);
		expect(message).toMatch(/development, incident/);
	});

	test("an unknown command names the known commands", () => {
		const parsed = parseInvocation(["deploy"]);
		expect(!parsed.ok).toBeTruthy();
		const message = parsed.ok ? "" : parsed.failure.message;
		expect(message).toMatch(/unknown command "deploy"/);
		expect(message).toMatch(/check, apply, init/);
	});
});
