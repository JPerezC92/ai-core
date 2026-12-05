/**
 * Infrastructure: the destination-local collision report.
 *
 * One path, one write: `.aicore/sync-report.md` under the destination root. The
 * report is not a distributed file and never enters the managed-path inventory,
 * so it can never become a desired path or a collision itself.
 *
 * A write the destination refuses is returned as a value rather than thrown: the
 * report is a diagnostic, and the caller must still be able to state the
 * collisions it describes. Any other exception stays an exception.
 */

import { join } from "node:path";

import type { SyncReportWrite, SyncReportWriter } from "#domain/synchronization/ports.ts";

import { isFileSystemError, writeTextFile } from "./local-files.ts";

/** Where the blocked run's report lives, relative to the destination root. */
export const SYNC_REPORT_RELATIVE_PATH = ".aicore/sync-report.md";

export class LocalSyncReport implements SyncReportWriter {
	async write(destinationRoot: string, report: string): Promise<SyncReportWrite> {
		const path = join(destinationRoot, SYNC_REPORT_RELATIVE_PATH);
		try {
			await writeTextFile(path, report);
			return { ok: true, path };
		} catch (error) {
			if (!isFileSystemError(error)) {
				throw error;
			}
			return { ok: false, reason: error instanceof Error ? error.message : String(error) };
		}
	}
}
