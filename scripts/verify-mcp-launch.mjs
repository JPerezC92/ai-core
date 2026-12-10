/**
 * Verify that every MCP registration this project configures starts.
 *
 * Reads `.opencode/opencode.jsonc`, then for each enabled local registration:
 *   1. rejects a command that prefixes a platform shell, because the editor
 *      resolves a platform shim itself and a shell prefix breaks the other
 *      platform;
 *   2. launches the configured command and completes one MCP `initialize`
 *      exchange, reporting a registration whose executable is absent as
 *      skipped rather than verified.
 *
 * Launching goes through `cross-spawn`, which is the resolution the editor
 * performs: on Windows a plain `spawn` cannot execute the `npx.cmd` shim, so
 * launching with a stricter mechanism than the editor's would fail for a
 * reason that has nothing to do with the configuration under test.
 *
 * Exit 0 only when no registration carries a shell prefix and every enabled
 * registration whose executable is `npx` completed the exchange. Any other
 * exit code means the guarantee is not established for at least one
 * registration.
 *
 * Usage: node scripts/verify-mcp-launch.mjs [--config <path>]
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";

import crossSpawn from "cross-spawn";

const DEFAULT_CONFIG_PATH = ".opencode/opencode.jsonc";
const REQUIRED_EXECUTABLE = "npx";
const HANDSHAKE_TIMEOUT_MS = 120_000;

/**
 * Executables whose launch form this check exercises.
 *
 * Only the npm-published form is covered: `npx` is the executable whose
 * on-disk shape differs per platform (a `.cmd` shim on Windows, a script on
 * Linux), which is the portability defect this check exists to catch. A
 * `uvx` registration pulls a Python toolchain on first use, and a `node`
 * registration depends on that package's own install, so exercising them here
 * would measure those dependencies rather than the launch form.
 */
const EXERCISED_EXECUTABLES = new Set(["npx"]);

/** Executables that are a platform shell rather than the program to launch. */
const SHELL_EXECUTABLES = new Set([
	"bash",
	"cmd",
	"cmd.exe",
	"command.com",
	"cscript",
	"fish",
	"powershell",
	"powershell.exe",
	"pwsh",
	"pwsh.exe",
	"sh",
	"wscript",
	"zsh",
]);

/** Strip JSONC comments and trailing commas without touching string content. */
function parseJsonc(source) {
	let withoutComments = "";
	let inString = false;
	for (let index = 0; index < source.length; index += 1) {
		const character = source[index];
		const next = source[index + 1];
		if (inString) {
			withoutComments += character;
			if (character === "\\") {
				withoutComments += next ?? "";
				index += 1;
			} else if (character === '"') {
				inString = false;
			}
			continue;
		}
		if (character === '"') {
			inString = true;
			withoutComments += character;
			continue;
		}
		if (character === "/" && next === "/") {
			while (index < source.length && source[index] !== "\n") index += 1;
			withoutComments += "\n";
			continue;
		}
		if (character === "/" && next === "*") {
			index += 2;
			while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) index += 1;
			index += 1;
			continue;
		}
		withoutComments += character;
	}
	return JSON.parse(withoutComments.replace(/,\s*([}\]])/gu, "$1"));
}

/** Report the executable name a command array launches, lowercased. */
function executableName(command) {
	return basename(command.replaceAll("\\", "/")).toLowerCase();
}

/** Complete one MCP `initialize` exchange with one configured registration. */
function handshake(server) {
	return new Promise((resolve) => {
		const [command, ...args] = server.command;
		let settled = false;
		let timer;
		let stderrTail = "";
		const finish = (result) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			child.kill("SIGTERM");
			resolve(result);
		};
		const child = crossSpawn(command, args, {
			stdio: ["pipe", "pipe", "pipe"],
			env: { ...process.env, ...server.environment },
		});

		timer = setTimeout(
			() =>
				finish({
					kind: "timeout",
					detail: `no initialize result within ${HANDSHAKE_TIMEOUT_MS}ms`,
				}),
			HANDSHAKE_TIMEOUT_MS,
		);

		let buffered = "";
		child.stdout.setEncoding("utf8");
		child.stdout.on("data", (chunk) => {
			buffered += chunk;
			let index = buffered.indexOf("\n");
			while (index !== -1) {
				const line = buffered.slice(0, index).trim();
				buffered = buffered.slice(index + 1);
				index = buffered.indexOf("\n");
				if (!line) continue;
				let message;
				try {
					message = JSON.parse(line);
				} catch {
					continue;
				}
				if (message.id === 1 && message.result?.serverInfo) {
					finish({ kind: "verified", detail: JSON.stringify(message.result.serverInfo) });
				}
			}
		});
		child.stderr.setEncoding("utf8");
		child.stderr.on("data", (chunk) => {
			stderrTail = (stderrTail + chunk).slice(-4000);
		});
		child.on("error", (error) => {
			if (error.code === "ENOENT") {
				finish({ kind: "missing", detail: `${command} is not available on this host` });
				return;
			}
			finish({ kind: "failed", detail: error.message });
		});
		child.on("exit", (code, signal) => {
			const excerpt = stderrTail
				.trim()
				.replace(/\s*\r?\n\s*/gu, " | ")
				.slice(-700);
			finish({
				kind: "failed",
				detail: `exited before initialize (code=${code} signal=${signal})${excerpt ? `: ${excerpt}` : ""}`,
			});
		});

		child.stdin.write(
			`${JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: "2024-11-05",
					capabilities: {},
					clientInfo: { name: "mcp-launch-verifier", version: "1.0.0" },
				},
			})}\n`,
		);
	});
}

/** Read the `--config` value, defaulting to the tracked configuration. */
function configPath(argv) {
	const index = argv.indexOf("--config");
	if (index === -1) return DEFAULT_CONFIG_PATH;
	const value = argv[index + 1];
	if (value === undefined || value.startsWith("--")) {
		throw new Error("--config requires a path");
	}
	return value;
}

async function main(argv) {
	const path = configPath(argv);
	const config = parseJsonc(readFileSync(path, "utf8"));
	const servers = Object.entries(config?.mcp?.servers ?? {});

	const verified = [];
	const skipped = [];
	const violations = [];
	const failed = [];
	const notExercised = [];

	for (const [name, server] of servers) {
		if (server.disabled === true || server.enabled === false) continue;
		if (!Array.isArray(server.command) || server.command.length === 0) continue;

		const executable = executableName(server.command[0]);
		if (SHELL_EXECUTABLES.has(executable)) {
			violations.push({ name, command: server.command, executable });
			continue;
		}
		if (!EXERCISED_EXECUTABLES.has(executable)) {
			notExercised.push({
				name,
				executable,
				reason: `the ${executable} launch form is outside this check's scope`,
			});
			continue;
		}

		const outcome = await handshake(server);
		if (outcome.kind === "verified") {
			verified.push({ name, executable, serverInfo: outcome.detail });
		} else if (outcome.kind === "missing") {
			skipped.push({ name, executable, reason: outcome.detail });
		} else {
			failed.push({ name, executable, detail: outcome.detail });
		}
	}

	const requiredUnverified = servers
		.filter(([, server]) => server.disabled !== true && server.enabled !== false)
		.filter(
			([, server]) =>
				Array.isArray(server.command) &&
				server.command.length > 0 &&
				executableName(server.command[0]) === REQUIRED_EXECUTABLE,
		)
		.map(([name]) => name)
		.filter((name) => !verified.some((entry) => entry.name === name));

	const report = {
		configPath: path,
		platform: process.platform,
		registrations: servers.length,
		verified: verified.map((entry) => entry.name),
		skipped,
		notExercised,
		violations,
		failed,
		requiredUnverified,
		details: verified,
	};
	process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

	const ok = violations.length === 0 && failed.length === 0 && requiredUnverified.length === 0;
	process.exitCode = ok ? 0 : 1;
}

await main(process.argv.slice(2));
