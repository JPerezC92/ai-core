/**
 * Domain rules: command-line parsing.
 *
 * Pure per scripts-shape P1: typed data in, typed data out, no IO.
 */

import { ADVANCED_COMMANDS, SUPPORTED_EDITORS, type AdvancedCommand, type SupportedEditor } from "#domain/constants.ts";
import { BASELINE_UNIT, type DistributionUnit, SELECTABLE_UNITS } from "#domain/synchronization/constants.ts";
import { fail, succeed, type Result } from "#domain/failures.ts";
import { isSupportedEditor } from "./selection.ts";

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
			readonly command: AdvancedCommand;
			readonly passthrough: readonly string[];
			readonly help: boolean;
	  }
	| { readonly kind: "help" };

const SYNC_FLAGS = ["--target", "--editor", "--unit"] as const;

type SyncFlag = (typeof SYNC_FLAGS)[number];

function isAdvancedCommand(value: string): value is AdvancedCommand {
	return (ADVANCED_COMMANDS as readonly string[]).includes(value);
}

/**
 * Parse the argument vector into a typed invocation.
 *
 * The wrapper owns only the flags it documents. Any other argument is either a
 * recognized advanced-command passthrough or a usage failure, so an unknown flag
 * can never be silently dropped before the engine sees it.
 */
export function parseInvocation(argv: readonly string[]): Result<ParsedInvocation> {
	const [command, ...rest] = argv;
	if (command === undefined || command === "--help" || command === "-h") {
		return succeed({ kind: "help" });
	}

	if (isAdvancedCommand(command)) {
		return succeed({
			kind: "advanced",
			command,
			passthrough: rest,
			help: rest.includes("--help") || rest.includes("-h"),
		});
	}

	if (command !== "sync") {
		return fail(
			"unavailable-configuration",
			`unknown command "${command}". Use "sync", or one of: ${ADVANCED_COMMANDS.join(", ")}.`,
		);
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
			return fail(
				"unavailable-configuration",
				`unrecognized option "${argument}" for "sync". Supported options: ${SYNC_FLAGS.join(", ")}.`,
			);
		}

		const flag = argument as SyncFlag;
		const value = rest[index + 1];
		if (value === undefined || value.startsWith("--")) {
			return fail("unavailable-configuration", `option "${flag}" requires a value.`);
		}
		if (flag === "--unit") {
			units.push(value);
			index += 1;
			continue;
		}
		if (collected[flag] !== undefined) {
			return fail("unavailable-configuration", `option "${flag}" was supplied more than once.`);
		}
		collected[flag] = value;
		index += 1;
	}

	return succeed({
		kind: "sync",
		...(collected["--target"] === undefined ? {} : { target: collected["--target"] }),
		...(collected["--editor"] === undefined ? {} : { editor: collected["--editor"] }),
		units,
		help,
	});
}

/**
 * Resolve the requested editor.
 *
 * A named editor the engine does not implement is refused by name; the CLI never
 * substitutes one editor for a requested another.
 */
export function resolveEditor(requested: string): Result<SupportedEditor> {
	if (isSupportedEditor(requested)) {
		return succeed(requested);
	}
	return fail("unsupported-editor", `unknown editor "${requested}". Supported: ${SUPPORTED_EDITORS.join(", ")}.`);
}

/**
 * Resolve the units an operator selected.
 *
 * An absent selection answers `undefined`, which leaves the destination's
 * recorded choice in force. The baseline is the one unit a selection cannot
 * make: it always travels, so naming it is refused rather than silently
 * accepted. A repeated unit is one choice, not an error, because the option is
 * repeatable and nothing about it is ambiguous.
 */
export function resolveUnits(requested: readonly string[]): Result<readonly DistributionUnit[] | undefined> {
	if (requested.length === 0) {
		return succeed(undefined);
	}
	const units: DistributionUnit[] = [];
	for (const value of requested) {
		if (value === BASELINE_UNIT) {
			return fail(
				"unavailable-configuration",
				`argument --unit: "${BASELINE_UNIT}" is not selectable; it always travels. ` +
					`Selectable units: ${SELECTABLE_UNITS.join(", ")}.`,
			);
		}
		const unit = SELECTABLE_UNITS.find((candidate) => candidate === value);
		if (unit === undefined) {
			return fail(
				"unavailable-configuration",
				`argument --unit: unknown unit "${value}". Selectable units: ${SELECTABLE_UNITS.join(", ")}.`,
			);
		}
		if (!units.includes(unit)) {
			units.push(unit);
		}
	}
	return succeed(units);
}
