// fnm exec cannot spawn Windows .cmd shims, so run npm's CLI through the Node
// fnm selected; npm's install layout differs between Windows and Linux.
// OpenCode substitutes this file into `node --input-type=module -e`, so the
// argument list starts at argv[1] there; running the file directly keeps the
// script path at argv[1] and starts the list at argv[2].
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const npmCli = join(
	dirname(process.execPath),
	process.platform === "win32" ? "node_modules/npm/bin/npx-cli.js" : "../lib/node_modules/npm/bin/npx-cli.js",
);
const scriptPath = fileURLToPath(import.meta.url);
const invokedAsFile = process.argv[1] !== undefined && resolve(process.argv[1]) === scriptPath;
const npmArguments = process.argv.slice(invokedAsFile ? 2 : 1);
const child = spawn(process.execPath, [npmCli, ...npmArguments], { stdio: "inherit" });

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
	process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
