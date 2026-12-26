/**
 * Delivery: command-line parsing.
 *
 * Turns the argument vector into a typed invocation. No IO.
 */

import { ADVANCED_COMMANDS, type CommandName } from "#domain/synchronization/constants.ts";

export type ParsedInvocation =
	| {
			readonly kind: "sync";
			readonly target?: string;
			readonly editor?: string;
			/** The units the operator named, in the order given; empty when none. */
			readonly units: readonly string[];
			readonly help: boolean;
	  }
	| {
			readonly kind: "advanced";
			readonly command: CommandName;
			readonly passthrough: readonly string[];
			readonly help: boolean;
	  }
	| { readonly kind: "help" };

export type InvocationParse =
	| { readonly ok: true; readonly value: ParsedInvocation }
	| { readonly ok: false; readonly message: string };

const SYNC_FLAGS = ["--target", "--editor", "--unit"] as const;

type SyncFlag = (typeof SYNC_FLAGS)[number];

function parsed(value: ParsedInvocation): InvocationParse {
	return { ok: true, value };
}

function rejected(message: string): InvocationParse {
	return { ok: false, message };
}

function isAdvancedCommand(value: string): value is CommandName {
	return (ADVANCED_COMMANDS as readonly string[]).includes(value);
}

/**
 * Parse the argument vector into a typed invocation.
 *
 * The wrapper owns only the flags it documents. Any other argument is either a
 * recognized advanced-command passthrough or a usage failure, so an unknown flag
 * can never be silently dropped before the engine sees it.
 */
export function parseInvocation(argv: readonly string[]): InvocationParse {
	const [command, ...rest] = argv;
	if (command === undefined || command === "--help" || command === "-h") {
		return parsed({ kind: "help" });
	}

	if (isAdvancedCommand(command)) {
		return parsed({
			kind: "advanced",
			command,
			passthrough: rest,
			help: rest.includes("--help") || rest.includes("-h"),
		});
	}

	if (command !== "sync") {
		return rejected(`unknown command "${command}". Use "sync", or one of: ${ADVANCED_COMMANDS.join(", ")}.`);
	}

	const collected: Partial<Record<SyncFlag, string>> = {};
	const units: string[] = [];
	let help = false;

	for (let index = 0; index < rest.length; index += 1) {
		const argument = rest[index];
		if (argument === undefined) {
			continue;
		}
		if (argument === "--help" || argument === "-h") {
			help = true;
			continue;
		}
		if (!(SYNC_FLAGS as readonly string[]).includes(argument)) {
			return rejected(
				`unrecognized option "${argument}" for "sync". Supported options: ${SYNC_FLAGS.join(", ")}.`,
			);
		}

		const flag = argument as SyncFlag;
		const value = rest[index + 1];
		if (value === undefined || value.startsWith("--")) {
			return rejected(`option "${flag}" requires a value.`);
		}
		if (flag === "--unit") {
			units.push(value);
			index += 1;
			continue;
		}
		if (collected[flag] !== undefined) {
			return rejected(`option "${flag}" was supplied more than once.`);
		}
		collected[flag] = value;
		index += 1;
	}

	return parsed({
		kind: "sync",
		...(collected["--target"] === undefined ? {} : { target: collected["--target"] }),
		...(collected["--editor"] === undefined ? {} : { editor: collected["--editor"] }),
		units,
		help,
	});
}
