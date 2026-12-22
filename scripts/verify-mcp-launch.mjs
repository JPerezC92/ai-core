/**
 * Verify that every MCP registration this project configures starts.
 *
 * Reads `.opencode/opencode.jsonc`, then for each enabled local registration:
 *   1. rejects a command that prefixes a platform shell, directly or behind
 *      an `fnm exec` prefix, because the editor resolves a platform shim
 *      itself and a shell prefix breaks the other platform;
 *   2. requires every `fnm exec` prefix to select the exact Node.js version
 *      declared in the root manifest;
 *   3. launches the configured command from the verifier's current working
 *      directory (the actual subdirectory when invoked from one, never
 *      rewritten to the project root) and completes one MCP `initialize`
 *      exchange, reporting a registration whose executable is absent as
 *      skipped rather than verified.
 *
 * Both npm-published registrations must be present, launch through the
 * manifest-pinned `fnm exec --using=<version> node --input-type=module -e
 * {file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs} -- …` form and
 * complete the exchange. The check expands OpenCode's `{file:...}` reference
 * relative to the config directory as OpenCode does, so it exercises the same
 * shared launcher from a root or subdirectory working directory. Launching goes through `cross-spawn`, which
 * is the resolution the editor performs: on Windows a plain `spawn` cannot
 * execute the `npx.cmd` shim, so launching with a stricter mechanism than the
 * editor's would fail for a reason that has nothing to do with the
 * configuration under test.
 *
 * Exit 0 only when no registration carries a shell prefix, every fnm prefix
 * selects the manifest version and every required npm-published registration
 * completed the exchange. Any other exit code means the guarantee is not
 * established for at least one registration.
 *
 * Usage: node scripts/verify-mcp-launch.mjs [--config <path>] [--manifest <path>]
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

import crossSpawn from "cross-spawn";

const DEFAULT_CONFIG_PATH = ".opencode/opencode.jsonc";
const DEFAULT_MANIFEST_NAME = "package.json";
const LAUNCHER_SCRIPT_PATH = ".aicore/core/tooling/mcp/launch-npx-cli.mjs";
const LAUNCHER_FILE_REFERENCE = `{file:../${LAUNCHER_SCRIPT_PATH}}`;
const REQUIRED_SERVERS = ["chrome-devtools", "memories"];
const HANDSHAKE_TIMEOUT_MS = 120_000;

/**
 * Executables whose launch form this check exercises.
 *
 * Only the npm-published form is covered: `npx` (or its `npx.cmd` shim) is
 * the executable whose on-disk shape differs per platform, which is the
 * portability defect this check exists to catch. A `uvx` registration pulls a
 * Python toolchain on first use, and a `node` registration depends on that
 * package's own install, so exercising them here would measure those
 * dependencies rather than the launch form.
 */
const EXERCISED_EXECUTABLES = new Set(["npx", "npx.cmd"]);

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

function isFnmExecutable(executable) {
	return executable === "fnm" || executable === "fnm.exe";
}

/** Derive the project root from the config path; `.opencode/` is the config directory. */
function projectRootFor(configPath) {
	const configDirectory = dirname(configPath);
	const root = basename(configDirectory) === ".opencode" ? dirname(configDirectory) : configDirectory;
	return resolve(root);
}

/**
 * Derive the manifest path from the config path unless `--manifest` names one.
 * A tracked `.opencode/opencode.jsonc` resolves to the package beside it.
 */
function manifestPathFor(argv, projectRoot) {
	const explicit = optionValue(argv, "--manifest");
	if (explicit !== undefined) return explicit;
	return resolve(projectRoot, DEFAULT_MANIFEST_NAME);
}

/** Read the exact Node.js version the root manifest requires. */
function readManifestVersion(path) {
	let manifest;
	try {
		manifest = JSON.parse(readFileSync(path, "utf8"));
	} catch (error) {
		throw new Error(`cannot read manifest ${path}: ${error.message}`);
	}
	const declared = manifest?.devEngines?.runtime?.version;
	if (typeof declared !== "string" || !/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u.test(declared)) {
		throw new Error(`manifest ${path} does not declare an exact devEngines.runtime.version`);
	}
	return declared.replace(/^v/u, "");
}

/**
 * Classify a configured command and collect every launch-form problem.
 * Problems are returned rather than thrown so one report names every
 * registration that fails.
 */
function inspectLaunch(command, manifestVersion, configDirectory) {
	const launcher = executableName(command[0]);
	if (SHELL_EXECUTABLES.has(launcher)) {
		return {
			kind: "shell",
			executable: launcher,
			fnmPrefixed: false,
			problems: [`prefixes a platform shell: ${launcher}`],
		};
	}
	if (!isFnmExecutable(launcher)) {
		return {
			kind: EXERCISED_EXECUTABLES.has(launcher) ? "npx" : "other",
			executable: launcher,
			form: EXERCISED_EXECUTABLES.has(launcher) ? launcher : "other",
			fnmPrefixed: false,
			problems: [],
		};
	}

	const problems = [];
	if (command[1] !== "exec") {
		problems.push("fnm is not followed by exec");
	}
	let index = 2;
	let selectedVersion;
	const usingArgument = command[index];
	if (typeof usingArgument === "string" && usingArgument.startsWith("--using=")) {
		selectedVersion = usingArgument.slice("--using=".length);
		index += 1;
	} else if (usingArgument === "--using") {
		selectedVersion = command[index + 1];
		index += 2;
	} else {
		problems.push("fnm exec does not name --using=<version>");
	}
	if (selectedVersion !== undefined) {
		const normalized = selectedVersion.replace(/^v/u, "");
		if (normalized.length === 0) {
			problems.push("fnm exec --using has no version");
		} else if (normalized !== manifestVersion) {
			problems.push(`fnm exec selects Node ${selectedVersion}, but the manifest declares ${manifestVersion}`);
		}
	}

	const inner = command[index];
	if (typeof inner !== "string" || inner.length === 0) {
		problems.push("fnm exec has no program to launch");
		return { kind: "fnm", executable: "", fnmPrefixed: true, problems };
	}
	const executable = executableName(inner);
	if (SHELL_EXECUTABLES.has(executable)) {
		return {
			kind: "shell",
			executable,
			fnmPrefixed: true,
			problems: [...problems, `fnm exec launches a platform shell: ${executable}`],
		};
	}
	if (executable === "node" || executable === "node.exe") {
		const nodeOptions = command.slice(index + 1);
		const hasModuleInput = nodeOptions[0] === "--input-type=module";
		const hasEval = nodeOptions[1] === "-e";
		const scriptReference = nodeOptions[2];
		const separator = nodeOptions[3];
		const rest = nodeOptions.slice(4);
		const referencePath =
			typeof scriptReference === "string" && scriptReference.startsWith("{file:") && scriptReference.endsWith("}")
				? scriptReference.slice("{file:".length, -1)
				: null;
		const launcherExists = referencePath !== null && existsSync(resolve(configDirectory, referencePath));
		if (
			hasModuleInput &&
			hasEval &&
			scriptReference === LAUNCHER_FILE_REFERENCE &&
			separator === "--" &&
			launcherExists &&
			rest.length > 0
		) {
			return {
				kind: "npx",
				executable: "node",
				form: "node-npx-cli",
				fnmPrefixed: true,
				problems,
			};
		}
		if (!hasModuleInput || !hasEval) {
			problems.push("fnm exec node must run --input-type=module -e with the launcher file reference");
		} else if (separator !== "--") {
			problems.push("fnm exec node -e launcher reference must be followed by -- and the npm arguments");
		} else if (scriptReference !== LAUNCHER_FILE_REFERENCE) {
			problems.push(`fnm exec node must reference ${LAUNCHER_FILE_REFERENCE}`);
		} else if (!launcherExists) {
			problems.push(`launcher script is missing: ${LAUNCHER_SCRIPT_PATH}`);
		} else if (rest.length === 0) {
			problems.push("launcher script has no npm arguments");
		}
		return {
			kind: "other",
			executable,
			form: "node",
			fnmPrefixed: true,
			problems,
		};
	}
	return {
		kind: EXERCISED_EXECUTABLES.has(executable) ? "npx" : "other",
		executable,
		form: EXERCISED_EXECUTABLES.has(executable) ? executable : "other",
		fnmPrefixed: true,
		problems,
	};
}

/**
 * Terminate a handshake's whole process tree.
 *
 * `fnm exec` spawns the inner command and waits instead of replacing itself,
 * so killing only the fnm process leaves `npx` and the MCP server running.
 * POSIX gets its own process group; Windows uses taskkill's tree mode because
 * Node cannot signal a process group there.
 */
function terminateProcessTree(child) {
	if (!child.pid) return;
	if (process.platform === "win32") {
		spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
		return;
	}
	try {
		process.kill(-child.pid, "SIGTERM");
	} catch {
		try {
			child.kill("SIGTERM");
		} catch {
			// The process already exited between the handshake and cleanup.
		}
	}
	const forceKill = setTimeout(() => {
		try {
			process.kill(-child.pid, "SIGKILL");
		} catch {
			try {
				child.kill("SIGKILL");
			} catch {
				// The process already exited after SIGTERM.
			}
		}
	}, 2000);
	forceKill.unref();
}

/** Expand OpenCode's `{file:...}` references relative to the config directory. */
function expandFileReferences(command, configDirectory) {
	return command.map((argument) =>
		typeof argument === "string"
			? argument.replace(/\{file:([^}]+)\}/gu, (_token, reference) =>
					readFileSync(resolve(configDirectory, reference), "utf8").trim(),
				)
			: argument,
	);
}

/** Complete one MCP `initialize` exchange with one configured registration from the actual launch directory. */
function handshake(server, configDirectory, launchCwd) {
	return new Promise((resolve) => {
		const [command, ...args] = expandFileReferences(server.command, configDirectory);
		let settled = false;
		let timer;
		let stderrTail = "";
		const finish = (result) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			terminateProcessTree(child);
			resolve(result);
		};
		const child = crossSpawn(command, args, {
			stdio: ["pipe", "pipe", "pipe"],
			cwd: launchCwd,
			env: { ...process.env, ...server.environment },
			detached: process.platform !== "win32",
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

		child.stdin.on("error", () => {
			// A command that dies before reading the request closes stdin; the
			// exit handler reports the cause, so EPIPE here is expected.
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

/** Read a `--name <value>` option from argv. */
function optionValue(argv, name) {
	const index = argv.indexOf(name);
	if (index === -1) return undefined;
	const value = argv[index + 1];
	if (value === undefined || value.startsWith("--")) {
		throw new Error(`${name} requires a path`);
	}
	return value;
}

/** Read the `--config` value, defaulting to the tracked configuration. */
function configPath(argv) {
	return optionValue(argv, "--config") ?? DEFAULT_CONFIG_PATH;
}

async function main(argv) {
	const path = configPath(argv);
	const configDirectory = dirname(resolve(path));
	const launchCwd = process.cwd();
	const projectRoot = projectRootFor(path);
	const manifestPath = manifestPathFor(argv, projectRoot);
	const manifestVersion = readManifestVersion(manifestPath);
	const config = parseJsonc(readFileSync(path, "utf8"));
	const servers = Object.entries(config?.mcp?.servers ?? {});
	const serverByName = new Map(servers);

	const verified = [];
	const skipped = [];
	const violations = [];
	const failed = [];
	const notExercised = [];
	const mustVerify = new Set();

	for (const requiredName of REQUIRED_SERVERS) {
		const server = serverByName.get(requiredName);
		if (!server) {
			violations.push({
				name: requiredName,
				command: null,
				executable: null,
				reason: "required registration is missing",
			});
			continue;
		}
		if (server.disabled === true || server.enabled === false) {
			violations.push({
				name: requiredName,
				command: server.command ?? null,
				executable: null,
				reason: "required registration is disabled",
			});
			continue;
		}
		if (!Array.isArray(server.command) || server.command.length === 0) {
			violations.push({
				name: requiredName,
				command: server.command ?? null,
				executable: null,
				reason: "required registration has no command",
			});
		}
	}

	for (const [name, server] of servers) {
		if (server.disabled === true || server.enabled === false) continue;
		if (!Array.isArray(server.command) || server.command.length === 0) continue;

		const launch = inspectLaunch(server.command, manifestVersion, configDirectory);
		const executable = launch.executable || executableName(server.command[0]);
		for (const problem of launch.problems) {
			violations.push({ name, command: server.command, executable, reason: problem });
		}
		if (
			REQUIRED_SERVERS.includes(name) &&
			!(launch.kind === "npx" && launch.fnmPrefixed && launch.form === "node-npx-cli")
		) {
			violations.push({
				name,
				command: server.command,
				executable,
				reason: `required registration must launch through fnm exec --using=${manifestVersion} node --input-type=module -e ${LAUNCHER_FILE_REFERENCE} -- …`,
			});
		}
		if (launch.kind === "shell") continue;
		if (launch.kind !== "npx") {
			notExercised.push({
				name,
				executable,
				reason: `the ${executable} launch form is outside this check's scope`,
			});
			continue;
		}

		mustVerify.add(name);
		const outcome = await handshake(server, configDirectory, launchCwd);
		if (outcome.kind === "verified") {
			verified.push({
				name,
				executable,
				form: launch.form,
				launcher: launch.fnmPrefixed ? "fnm" : "direct",
				nodeVersion: launch.fnmPrefixed ? manifestVersion : null,
				serverInfo: outcome.detail,
			});
		} else if (outcome.kind === "missing") {
			skipped.push({ name, executable, reason: outcome.detail });
		} else {
			failed.push({ name, executable, detail: outcome.detail });
		}
	}

	const requiredUnverified = [...new Set([...REQUIRED_SERVERS, ...mustVerify])].filter(
		(name) => !verified.some((entry) => entry.name === name),
	);

	const report = {
		configPath: path,
		configDirectory,
		launchCwd,
		manifestPath,
		manifestVersion,
		platform: process.platform,
		registrations: servers.length,
		requiredServers: REQUIRED_SERVERS,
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
