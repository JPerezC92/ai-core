/**
 * Delivery: operator-facing reporting.
 *
 * The delivery edge owns all transport encodings — operator copy, exit statuses
 * and stream selection — so the application operations stay free of them
 * (contract C6, scripts-shape P2).
 */

import { EXIT_DRIFT, EXIT_OK } from "#delivery/exit-status.ts";
import {
	reportOutcome,
	synchronizationNotCurrent,
	type SynchronizationReport,
} from "#delivery/synchronization-report.ts";
import type { SynchronizeOutcome } from "#domain/outcomes.ts";
import type { OperationOutcome } from "#domain/synchronization/failures.ts";

/** Render one reported result as the lines the operator reads. */
export function renderReport(report: SynchronizationReport): {
	stdout: string[];
	stderr: string[];
	status: number;
} {
	return {
		stdout: report.stdout.trim() === "" ? [] : [report.stdout.trim()],
		stderr: report.stderr.trim() === "" ? [] : [report.stderr.trim()],
		status: report.exitCode,
	};
}

/**
 * Render a completed synchronization.
 *
 * The exit status reflects the last operation, so a failed write or a failed
 * verification is never reported as success.
 */
export function renderSync(outcome: SynchronizeOutcome): {
	stdout: string[];
	stderr: string[];
	status: number;
} {
	const stdout: string[] = [];
	const stderr: string[] = [];
	for (const run of outcome.runs) {
		const rendered = renderOutcome(run);
		stdout.push(...rendered.stdout);
		stderr.push(...rendered.stderr);
	}

	const last = outcome.runs[outcome.runs.length - 1];
	const lastStatus = last === undefined ? EXIT_DRIFT : reportOutcome(last).exitCode;

	if (outcome.current) {
		stdout.push(`sync: ${outcome.destination} is current (${outcome.editor}).`);
		return { stdout, stderr, status: EXIT_OK };
	}

	const wroteSuccessfully = last !== undefined && outcome.runs.length > 1 && lastStatus !== EXIT_OK;
	stderr.push(
		wroteSuccessfully
			? `sync: the write to ${outcome.destination} succeeded, but the engine reports the ` +
					"destination is not current. Its result above is authoritative and is not " +
					"overridden here."
			: synchronizationNotCurrent(outcome.destination, lastStatus),
	);

	return { stdout, stderr, status: lastStatus };
}

/** Render one operation's domain result as the lines the operator reads. */
function renderOutcome(outcome: OperationOutcome): { stdout: string[]; stderr: string[] } {
	const report = reportOutcome(outcome);
	return {
		stdout: report.stdout.trim() === "" ? [] : [report.stdout.trim()],
		stderr: report.stderr.trim() === "" ? [] : [report.stderr.trim()],
	};
}
