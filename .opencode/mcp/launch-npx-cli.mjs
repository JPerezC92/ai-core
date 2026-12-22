// fnm exec cannot spawn Windows .cmd shims, so run npm's CLI through the Node
// fnm selected; npm's install layout differs between Windows and Linux.
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";

const npmCli = join(
	dirname(process.execPath),
	process.platform === "win32" ? "node_modules/npm/bin/npx-cli.js" : "../lib/node_modules/npm/bin/npx-cli.js",
);
const child = spawn(process.execPath, [npmCli, ...process.argv.slice(2)], { stdio: "inherit" });

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
	process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
