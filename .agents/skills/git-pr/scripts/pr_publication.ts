/** Unified CLI for pull-request body rendering, pre-publication checks and persisted verification. */

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { readAttributionPolicy } from "#scripts/attribution_scan/infrastructure/adapters/policy_document.ts";
import { isDirectExecution, printError, printOut, toSortedJson } from "#scripts/cli_delivery.ts";
import { RenderPublication } from "#scripts/pr_content/application/render_publication.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import {
	InputOutputFailure,
	readPublicationInput,
	readStdinText,
	readText,
	writeArtifactAtomically,
} from "#scripts/pr_content/infrastructure/filesystem.ts";
import { CheckLocalPublication } from "#scripts/pr_verification/application/check_local_publication.ts";
import { CollectLocalInventory } from "#scripts/pr_verification/application/collect_local_inventory.ts";
import { VerifyPersistedPublication } from "#scripts/pr_verification/application/verify_persisted_publication.ts";
import { VerificationError } from "#scripts/pr_verification/domain/records.ts";
import { decodePersistedCapture } from "#scripts/pr_verification/infrastructure/adapters/pr_capture.ts";
import { GitBoundaryError, GitReader } from "#scripts/pr_verification/infrastructure/git_reader.ts";

const PROGRAM_NAME = "pr_publication.ts";
const COMMAND_NAMES = ["render", "check-local", "verify"] as const;
type CommandName = (typeof COMMAND_NAMES)[number];

interface CommandSpec {
	readonly required: readonly string[];
	readonly optional: readonly string[];
	readonly usage: string;
}

const COMMAND_SPECS: Readonly<Record<CommandName, CommandSpec>> = {
	render: {
		required: ["--input", "--output"],
		optional: [],
		usage: `usage: ${PROGRAM_NAME} render --input <publication.json> --output <body.md>`,
	},
	"check-local": {
		required: ["--input", "--base"],
		optional: ["--body", "--policy"],
		usage: `usage: ${PROGRAM_NAME} check-local --input <publication.json> --base <base-ref> [--body <body.md>] [--policy <policy.json>]`,
	},
	verify: {
		required: ["--input", "--persisted"],
		optional: ["--pr", "--head", "--policy"],
		usage: `usage: ${PROGRAM_NAME} verify --input <publication.json> --persisted <capture.json|-> [--pr <number>] [--head <head-sha>] [--policy <policy.json>]`,
	},
};

/** Default attribution policy bundled inside this skill's `references/` directory. */
const DEFAULT_POLICY_PATH = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"../references/_attribution-patterns.json",
);

export class UsageError extends Error {
	readonly command: CommandName | undefined;

	constructor(message: string, command?: CommandName) {
		super(message);
		this.name = "UsageError";
		this.command = command;
	}
}

function isCommandName(value: string): value is CommandName {
	return (COMMAND_NAMES as readonly string[]).includes(value);
}

function positiveInteger(value: string): number | null {
	const trimmed = value.trim();
	if (!/^[+-]?[0-9]+$/u.test(trimmed)) return null;
	const parsed = Number(trimmed);
	return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export type ParsedCli =
	| { readonly help: true; readonly command?: CommandName }
	| { readonly help: false; readonly command: CommandName; readonly options: ReadonlyMap<string, string> };

export function parseArguments(argv: readonly string[]): ParsedCli {
	const first = argv[0];
	if (first === undefined) {
		throw new UsageError("the following arguments are required: command");
	}
	if (first === "-h" || first === "--help") {
		return { help: true };
	}
	if (!isCommandName(first)) {
		throw new UsageError(
			`argument command: invalid choice: '${first}' (choose from 'render', 'check-local', 'verify')`,
		);
	}
	const spec = COMMAND_SPECS[first];
	const allowed = new Set([...spec.required, ...spec.optional]);
	const options = new Map<string, string>();
	const unrecognized: string[] = [];

	for (let index = 1; index < argv.length; index += 1) {
		const argument = argv[index] ?? "";
		if (argument === "-h" || argument === "--help") {
			return { help: true, command: first };
		}
		if (!allowed.has(argument)) {
			unrecognized.push(argument);
			continue;
		}
		const value = argv[index + 1];
		if (value === undefined) {
			throw new UsageError(`argument ${argument}: expected one argument`, first);
		}
		options.set(argument, value);
		index += 1;
	}

	if (first === "verify") {
		const prValue = options.get("--pr");
		if (prValue !== undefined && positiveInteger(prValue) === null) {
			throw new UsageError(`argument --pr: a positive integer is required: ${prValue}`, first);
		}
	}

	const missing = spec.required.filter((option) => !options.has(option));
	if (missing.length > 0) {
		throw new UsageError(`the following arguments are required: ${missing.join(", ")}`, first);
	}
	if (unrecognized.length > 0) {
		throw new UsageError(`unrecognized arguments: ${unrecognized.join(" ")}`, first);
	}
	return { help: false, command: first, options };
}

function topLevelUsage(): string {
	return [
		`usage: ${PROGRAM_NAME} <render|check-local|verify> [options]`,
		`  ${COMMAND_SPECS.render.usage}`,
		`  ${COMMAND_SPECS["check-local"].usage}`,
		`  ${COMMAND_SPECS.verify.usage}`,
	].join("\n");
}

function reportUsage(error: UsageError): number {
	if (error.command === undefined) {
		printError(`usage: ${PROGRAM_NAME} <render|check-local|verify> [options]\n`);
		printError(`${PROGRAM_NAME}: error: ${error.message}\n`);
		return 2;
	}
	printError(`${COMMAND_SPECS[error.command].usage}\n`);
	printError(`${PROGRAM_NAME} ${error.command}: error: ${error.message}\n`);
	return 2;
}

function reportVerificationRefusal(error: VerificationError): number {
	const payload: Record<string, unknown> = {
		code: error.code,
		message: error.message,
		...(error.details?.pr_number === undefined ? {} : { pr_number: error.details.pr_number }),
		...(error.details?.head_sha === undefined ? {} : { head_sha: error.details.head_sha }),
		...(error.details?.base === undefined ? {} : { base: error.details.base }),
		...(error.details?.matches === undefined ? {} : { matches: error.details.matches }),
		...(error.details?.exclusions === undefined ? {} : { exclusions: error.details.exclusions }),
	};
	printOut(`${toSortedJson(payload)}\n`);
	return 1;
}

export function main(argv: readonly string[]): number {
	let parsed: ParsedCli;
	try {
		parsed = parseArguments(argv);
	} catch (error) {
		if (error instanceof UsageError) return reportUsage(error);
		throw error;
	}

	if (parsed.help) {
		const text = parsed.command === undefined ? topLevelUsage() : COMMAND_SPECS[parsed.command].usage;
		printOut(`${text}\n`);
		return 0;
	}

	const options = parsed.options;
	try {
		if (parsed.command === "render") {
			const result = new RenderPublication(
				readPublicationInput,
				writeArtifactAtomically,
				renderPublication,
			).execute({
				inputPath: options.get("--input")!,
				bodyPath: options.get("--output")!,
			});
			if (isPublicationError(result)) {
				printOut(`${toSortedJson({ code: result.code, message: result.message })}\n`);
				return 1;
			}
			printOut(`${toSortedJson(result)}\n`);
			return 0;
		}

		if (parsed.command === "check-local") {
			const bodyPath = options.get("--body");
			const result = new CheckLocalPublication(
				readPublicationInput,
				renderPublication,
				readAttributionPolicy,
				new CollectLocalInventory(new GitReader()),
				readText,
			).execute({
				inputPath: options.get("--input")!,
				base: options.get("--base")!,
				policyPath: options.get("--policy") ?? DEFAULT_POLICY_PATH,
				...(bodyPath === undefined ? {} : { bodyPath }),
			});
			if (result instanceof VerificationError) return reportVerificationRefusal(result);
			printOut(`${toSortedJson(result)}\n`);
			return 0;
		}

		const persistedTarget = options.get("--persisted")!;
		const prText = options.get("--pr");
		const expectedPrNumber = prText === undefined ? undefined : (positiveInteger(prText) ?? undefined);
		const expectedHead = options.get("--head");
		const result = new VerifyPersistedPublication(
			readPublicationInput,
			renderPublication,
			() => {
				const rawText = persistedTarget === "-" ? readStdinText() : readText(persistedTarget);
				return decodePersistedCapture(JSON.parse(rawText));
			},
			readAttributionPolicy,
		).execute({
			inputPath: options.get("--input")!,
			policyPath: options.get("--policy") ?? DEFAULT_POLICY_PATH,
			...(expectedPrNumber === undefined ? {} : { expectedPrNumber }),
			...(expectedHead === undefined ? {} : { expectedHead }),
		});
		if (result instanceof VerificationError) return reportVerificationRefusal(result);
		printOut(`${toSortedJson(result)}\n`);
		return 0;
	} catch (error) {
		if (error instanceof GitBoundaryError) {
			printError(`git read failure: ${error.message}\n`);
			return 2;
		}
		if (error instanceof SyntaxError || error instanceof InputOutputFailure) {
			printError(`input/output failure: ${error.message}\n`);
			return 2;
		}
		throw error;
	}
}

if (isDirectExecution(import.meta.url)) process.exitCode = main(process.argv.slice(2));
