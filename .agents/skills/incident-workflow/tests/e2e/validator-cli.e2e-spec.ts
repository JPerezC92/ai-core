import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { createIncidentFixture as createFixture, writeFreshState } from "#tests/support/incident-validator-fixtures.ts";

const entry = resolve(dirname(fileURLToPath(import.meta.url)), "../../scripts/validate_incident_workflow.ts");
const temporaryDirectories: string[] = [];

function createIncidentFixture(citation?: string) {
	const root = mkdtempSync(join(tmpdir(), "incident-validator-test-"));
	temporaryDirectories.push(root);
	return createFixture(root, citation);
}

afterEach(() => {
	for (const directory of temporaryDirectories.splice(0)) {
		rmSync(directory, { recursive: true, force: true });
	}
});

function runValidator(args: string[]) {
	const result = spawnSync(process.execPath, [entry, ...args], { encoding: "utf8" });
	if (result.error) throw result.error;
	return result;
}

describe("incident validator CLI modes", () => {
	it("checks a sequential isolated working set through authorized collapse", () => {
		const fixture = createIncidentFixture();
		const state = join(fixture.analysis, "state.md");
		const setPhase = (phase: string) => {
			const text = readFileSync(state, "utf8").replace(/Phase: "[^"]+"/, `Phase: "${phase}"`);
			writeFileSync(state, text);
		};
		setPhase("identify");
		for (const step of ["identify", "investigate", "synthesize"]) {
			expect(runValidator([fixture.analysis, "--step", step]).status).toBe(0);
			setPhase(step);
			expect(runValidator([fixture.analysis]).status).toBe(0);
		}
		expect(runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]).status).toBe(0);
		rmSync(fixture.analysis, { recursive: true });
		rmSync(join(fixture.ticket, "response-draft.md"));
		expect(runValidator([fixture.ticket, "--close-out", "--repo-root", fixture.root]).status).toBe(0);
		expect(readFileSync(join(fixture.ticket, "screenshots", "response-1", "01_source_entity.png"), "utf8")).toBe(
			"fixture",
		);
	});
	it("validates a completed analysis by default", () => {
		const fixture = createIncidentFixture();
		const result = runValidator([fixture.analysis]);
		expect(result.status).toBe(0);
		expect(result.stdout).toContain(`Analysis: ${fixture.analysis}  Phase: synthesize`);
		expect(result.stderr).toBe("");
	});

	it("validates a complete scaffold", () => {
		const fixture = createIncidentFixture();
		const result = runValidator([fixture.analysis, "--scaffold"]);
		expect(result.status).toBe(0);
		expect(result.stdout).toBe(`ok  scaffold: ${fixture.analysis}\n`);
		expect(result.stderr).toBe("");
	});

	it("validates one named step", () => {
		const fixture = createIncidentFixture();
		const result = runValidator([fixture.analysis, "--step", "identify"]);
		expect(result.status).toBe(0);
		expect(result.stdout).toBe(`ok  step identify (01-identify.md)  [analysis: ${fixture.analysis}]\n`);
		expect(result.stderr).toBe("");
	});

	it("validates the complete pre-close set", () => {
		const fixture = createIncidentFixture();
		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);
		expect(result.status).toBe(0);
		expect(result.stdout).toBe(`ok  pre-close: ${fixture.ticket}  (ticket_999999.md)\n`);
		expect(result.stderr).toBe("");
	});

	it("rejects an escaping path before close", () => {
		const fixture = createIncidentFixture("../outside.png");
		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);
		expect(result.status).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toContain("PRE-CLOSE-6: cited path escapes the ticket root: ../outside.png");
	});

	it("rejects a close-out while working files remain", () => {
		const fixture = createIncidentFixture();
		const result = runValidator([fixture.ticket, "--close-out", "--repo-root", fixture.root]);
		expect(result.status).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toContain("CLOSE-1: working analysis file remains after close:");
		expect(result.stderr).toContain("CLOSE-2: response-draft.md remains after close");
	});

	it("skips a close-out that has no ticket record with exit status 2", () => {
		const empty = mkdtempSync(join(tmpdir(), "incident-validator-test-"));
		temporaryDirectories.push(empty);
		const result = runValidator([empty, "--close-out"]);
		expect(result.status).toBe(2);
		expect(result.stdout).toBe("");
		expect(result.stderr).toBe(`CLOSE-SKIPPED: ticket_<id>.md not found at ${empty}\n`);
	});

	// Source: the finding that --close-out ended in a stack trace where --pre-close printed one line.
	// A link to itself is unreadable for every user; a removed read permission is not for root.
	it.each([
		["ticket record", "ticket/ticket_999999.md"],
		["problem register", "incidents/diagnostics/problems.md"],
		["symptom register", "incidents/diagnostics/symptoms.md"],
		["cited image", "ticket/screenshots/response-1/01_source_entity.png"],
	])("reports an unreadable %s at close-out as one line", (_subject, path) => {
		const fixture = createIncidentFixture();
		rmSync(fixture.analysis, { recursive: true });
		rmSync(join(fixture.ticket, "response-draft.md"));
		const unreadable = join(fixture.root, path);
		rmSync(unreadable);
		symlinkSync(basename(unreadable), unreadable);

		const result = runValidator([fixture.ticket, "--close-out", "--repo-root", fixture.root]);

		expect(result.status).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toMatch(/^CLOSE-IO: ELOOP: [^\n]+\n$/);
		expect(result.stderr).toContain(basename(unreadable));
	});

	it("prints usage for --help and -h with exit status 0", () => {
		for (const flag of ["--help", "-h"]) {
			const result = runValidator([flag]);
			expect(result.status).toBe(0);
			expect(result.stdout).toContain("usage: validate_incident_workflow.ts");
			expect(result.stdout).toContain("Exit code 0 = pass, 1 = fail, 2 = close-out skipped.");
			expect(result.stderr).toBe("");
		}
	});

	it("reports an unrecognized argument on stderr with exit status 2", () => {
		const result = runValidator(["/fixture", "--unknown"]);

		expect(result.status).toBe(2);
		expect(result.stdout).toBe("");
		expect(result.stderr).toBe(
			"usage: validate_incident_workflow.ts [-h] [--step {identify,investigate,synthesize} | --scaffold | --pre-close | --close-out] [--repo-root REPO_ROOT] analysis_dir\n" +
				"validate_incident_workflow.ts: error: unrecognized arguments: --unknown\n",
		);
	});

	it("refuses a malformed command line on stderr with exit status 2", () => {
		const refusals: ReadonlyArray<readonly [readonly string[], string]> = [
			[[], "the following arguments are required: analysis_dir"],
			[
				["/fixture", "--step", "guess"],
				"argument --step: invalid choice: 'guess' (choose from 'identify', 'investigate', 'synthesize')",
			],
			[["/fixture", "--scaffold", "--pre-close"], "argument --pre-close: not allowed with argument --scaffold"],
			[["/fixture", "--s"], "ambiguous option: --s could match --step, --scaffold"],
			[["/fixture", "--scaffold=x"], "argument --scaffold: ignored explicit argument 'x'"],
		];

		for (const [args, message] of refusals) {
			const result = runValidator([...args]);

			expect(result.status, message).toBe(2);
			expect(result.stdout).toBe("");
			expect(result.stderr).toContain(`validate_incident_workflow.ts: error: ${message}\n`);
		}
	});

	it("reports warnings on stderr without changing the exit status", () => {
		const fixture = createIncidentFixture();
		writeFreshState(fixture.analysis, 2);

		const result = runValidator([fixture.analysis, "--scaffold"]);

		expect(result.status).toBe(0);
		expect(result.stderr).toContain("WARN: CONCURRENT: another session updated 2 minutes ago");
	});

	it("accepts the analysis directory after an end-of-options separator", () => {
		const fixture = createIncidentFixture();
		const result = runValidator(["--", fixture.analysis]);
		expect(result.status).toBe(0);
		expect(result.stdout).toContain(`Analysis: ${fixture.analysis}  Phase: synthesize`);
	});

	it("reports an unreadable state header", () => {
		const root = mkdtempSync(join(tmpdir(), "incident-validator-test-"));
		temporaryDirectories.push(root);
		const analysis = join(root, "analysis");
		mkdirSync(analysis, { recursive: true });

		const result = runValidator([analysis]);

		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/^HEADER-ERROR: /);
	});
});

const INTERLEAVED_IMAGES: ReadonlyArray<readonly [string, string]> = [
	["img tag", '<img src="https://example.test/1.png" alt="The order detail">'],
	["Markdown", "![The order detail](https://example.test/1.png)"],
	["image marker", "{{image1}}"],
];

function draftWith(imageBlock: string, placementRequest?: string): string {
	return [
		"# Response Draft — Ticket 999999",
		"",
		"## Public payload",
		"",
		"Hello.",
		"",
		"The order detail shows the item (ver Imagen1).",
		"",
		"**Imagen1 — The order detail**",
		imageBlock,
		"",
		"Prose after the image that should precede the block.",
		"",
		"## Internal-only metadata — never publish",
		"",
		...(placementRequest === undefined ? [] : [`User placement request: ${placementRequest}`]),
		"",
		"## Self-audit",
		"",
		"PASS",
		"",
	].join("\n");
}

const END_DRAFT = [
	"# Response Draft — Ticket 999999",
	"",
	"## Public payload",
	"",
	"Hello.",
	"",
	"The order detail shows the item (ver Imagen1).",
	"",
	"<details>",
	"  <summary>View the SQL queries used</summary>",
	"  <pre>SELECT 1;</pre>",
	"</details>",
	"",
	"<!-- Template note: the example <img src=example> and more prose do not count. -->",
	"",
	"**Imagen1 — The order detail**",
	'<img src="https://example.test/1.png" alt="The order detail">',
	"",
	"**Imagen2 — The summary**",
	"![The summary](https://example.test/2.png)",
	"",
	"**Imagen3 — The closing**",
	"{{image3}}",
	"",
	"## Internal-only metadata — never publish",
	"",
	"<!-- User placement request: <texto> -->",
	"",
	"User placement request: <texto>",
	"",
	"## Self-audit",
	"",
	"PASS",
	"",
].join("\n");

describe("incident validator CLI pre-close image placement", () => {
	it.each(INTERLEAVED_IMAGES)("rejects an interleaved %s image without a recorded request", (_name, imageBlock) => {
		const fixture = createIncidentFixture();
		writeFileSync(join(fixture.ticket, "response-draft.md"), draftWith(imageBlock), "utf8");

		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);

		expect(result.status).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toContain(
			"PRE-CLOSE-12: prose appears after an image or caption in ## Public payload: Prose after the image that should precede the block.",
		);
	});

	it("accepts images at the end after prose and a collapsible block", () => {
		const fixture = createIncidentFixture();
		writeFileSync(join(fixture.ticket, "response-draft.md"), END_DRAFT, "utf8");

		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);

		expect(result.status).toBe(0);
		expect(result.stdout).toBe(`ok  pre-close: ${fixture.ticket}  (ticket_999999.md)\n`);
		expect(result.stderr).toBe("");
	});

	it.each(INTERLEAVED_IMAGES)("accepts an interleaved %s image with a recorded user request", (_name, imageBlock) => {
		const fixture = createIncidentFixture();
		const request = "The user asked for Imagen1 before the second paragraph.";
		writeFileSync(join(fixture.ticket, "response-draft.md"), draftWith(imageBlock, request), "utf8");

		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);

		expect(result.status).toBe(0);
		expect(result.stdout).toBe(`ok  pre-close: ${fixture.ticket}  (ticket_999999.md)\n`);
		expect(result.stderr).toBe("");
	});

	it("still rejects an interleaved image when the request line holds only the template placeholder", () => {
		const fixture = createIncidentFixture();
		writeFileSync(
			join(fixture.ticket, "response-draft.md"),
			draftWith('<img src="https://example.test/1.png" alt="The order detail">', "<texto>"),
			"utf8",
		);

		const result = runValidator([fixture.ticket, "--pre-close", "--repo-root", fixture.root]);

		expect(result.status).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toContain("PRE-CLOSE-12: prose appears after an image or caption in ## Public payload:");
	});
});
