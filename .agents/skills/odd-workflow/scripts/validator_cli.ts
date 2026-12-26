import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function runValidator(moduleUrl: string, main: (args: string[]) => number): void {
	const entry = process.argv[1];
	if (entry === undefined || pathToFileURL(resolve(entry)).href !== moduleUrl) return;

	try {
		process.exitCode = main(process.argv.slice(2));
	} catch (error) {
		// Only the executable translates filesystem failures; imported validators keep throwing.
		if (!(error instanceof Error && "path" in error && "syscall" in error)) throw error;
		console.error(error.message.replace(/[\r\n\u2028\u2029]+/gu, " "));
		process.exitCode = 1;
	}
}
