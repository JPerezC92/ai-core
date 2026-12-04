/**
 * Infrastructure: the destination-local collision report.
 *
 * One path, one write: `.aicore/sync-report.md` under the destination root. The
 * report is not a distributed file and never enters the managed-path inventory,
 * so it can never become a desired path or a collision itself.
 */

import { join } from "node:path";

import { writeTextFile } from "./local-files.ts";

/** Where the blocked run's report lives, relative to the destination root. */
export const SYNC_REPORT_RELATIVE_PATH = ".aicore/sync-report.md";

export class LocalSyncReport {
	/**
	 * Write the report and return its absolute path, so the caller can name it.
	 */
	async write(destinationRoot: string, report: string): Promise<string> {
		const path = join(destinationRoot, SYNC_REPORT_RELATIVE_PATH);
		await writeTextFile(path, report);
		return path;
	}
}
