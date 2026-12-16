import { describe, expect, it } from "vitest";

import { parseArguments, UsageError } from "#scripts/pr_publication.ts";

describe("pr_publication CLI argument parsing", () => {
	it("recognizes top-level and subcommand help flags", () => {
		expect(parseArguments(["--help"])).toEqual({ help: true });
		expect(parseArguments(["-h"])).toEqual({ help: true });
		expect(parseArguments(["render", "--help"])).toEqual({ help: true, command: "render" });
		expect(parseArguments(["check-local", "-h"])).toEqual({ help: true, command: "check-local" });
		expect(parseArguments(["verify", "--help"])).toEqual({ help: true, command: "verify" });
	});

	it("parses valid render, check-local and verify invocations with required and optional options", () => {
		const render = parseArguments(["render", "--input", "a.json", "--output", "body.md"]);
		expect(render).toEqual({
			help: false,
			command: "render",
			options: new Map([
				["--input", "a.json"],
				["--output", "body.md"],
			]),
		});

		const checkLocal = parseArguments([
			"check-local",
			"--input",
			"a.json",
			"--base",
			"origin/main",
			"--body",
			"body.md",
			"--policy",
			"policy.json",
		]);
		expect(checkLocal).toEqual({
			help: false,
			command: "check-local",
			options: new Map([
				["--input", "a.json"],
				["--base", "origin/main"],
				["--body", "body.md"],
				["--policy", "policy.json"],
			]),
		});

		const verify = parseArguments([
			"verify",
			"--input",
			"a.json",
			"--persisted",
			"-",
			"--pr",
			"266",
			"--head",
			"abcdef1",
			"--policy",
			"policy.json",
		]);
		expect(verify).toEqual({
			help: false,
			command: "verify",
			options: new Map([
				["--input", "a.json"],
				["--persisted", "-"],
				["--pr", "266"],
				["--head", "abcdef1"],
				["--policy", "policy.json"],
			]),
		});
	});

	it("rejects missing commands, retired command names, missing required flags and missing option values", () => {
		const cases: ReadonlyArray<{ readonly args: readonly string[]; readonly pattern: RegExp }> = [
			{ args: [], pattern: /required: command/u },
			{ args: ["snapshot", "--input", "a.json"], pattern: /invalid choice: 'snapshot'/u },
			{ args: ["prepare-snapshot", "--receipt", "r.json"], pattern: /invalid choice: 'prepare-snapshot'/u },
			{ args: ["prepare-local", "--pr", "1", "--base", "main"], pattern: /invalid choice: 'prepare-local'/u },
			{ args: ["render", "--input", "a.json"], pattern: /required: --output/u },
			{ args: ["render", "--input"], pattern: /argument --input: expected one argument/u },
			{ args: ["check-local", "--input", "a.json"], pattern: /required: --base/u },
			{ args: ["verify", "--input", "a.json"], pattern: /required: --persisted/u },
		];

		for (const item of cases) {
			expect(() => parseArguments(item.args), item.args.join(" ")).toThrow(UsageError);
			expect(() => parseArguments(item.args), item.args.join(" ")).toThrow(item.pattern);
		}
	});

	it("rejects unrecognized or retired flags and non-positive --pr values", () => {
		const cases: ReadonlyArray<{ readonly args: readonly string[]; readonly pattern: RegExp }> = [
			{
				args: ["render", "--input", "a.json", "--output", "b.md", "--decisions", "d.json"],
				pattern: /unrecognized arguments: --decisions d\.json/u,
			},
			{
				args: ["verify", "--input", "a.json", "--persisted", "-", "--baseline", "b.json"],
				pattern: /unrecognized arguments: --baseline b\.json/u,
			},
			{ args: ["verify", "--input", "a.json", "--persisted", "-", "--pr", "0"], pattern: /positive integer/u },
			{ args: ["verify", "--input", "a.json", "--persisted", "-", "--pr", "-3"], pattern: /positive integer/u },
			{ args: ["verify", "--input", "a.json", "--persisted", "-", "--pr", "abc"], pattern: /positive integer/u },
		];

		for (const item of cases) {
			expect(() => parseArguments(item.args), item.args.join(" ")).toThrow(UsageError);
			expect(() => parseArguments(item.args), item.args.join(" ")).toThrow(item.pattern);
		}
	});
});
