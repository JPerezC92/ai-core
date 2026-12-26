/**
 * Infrastructure: the destination-local collision report.
 *
 * One path, one write, at the path the caller cleared. The report is not a distributed file and never enters the managed-path inventory,
 * so it can never become a desired path or a collision itself.
 *
 * A write the destination refuses is returned as a value rather than thrown: the
 * report is a diagnostic, and the caller must still be able to state the
 * collisions it describes. Any other exception stays an exception.
 */

import type { SyncReportWrite, SyncReportWriter } from "#domain/synchronization/ports.ts";

import { isFileSystemError, writeTextFile } from "./local-files.ts";

export class LocalSyncReport implements SyncReportWriter {
	async write(path: string, report: string): Promise<SyncReportWrite> {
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
