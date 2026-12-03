/**
 * End to end: the root instruction document's project-owned title.
 *
 * One behavioral concern — how a destination's own title is established,
 * preserved and verified. A created root document is an intermediate state that
 * is not current until its owner places a title; a valid title survives `apply`
 * and `check` and may be renamed without reconciliation; and a document whose
 * title sits in the project region is refused until the owner moves that one
 * line. Competing headings are never resolved by the tool.
 *
 * Level: entry point. Every case invokes the assembled command over a disposable
 * source and destination, so the exit status and the reported text are the ones
 * an operator sees.
 */

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { BINDINGS_RELATIVE_PATH } from "#domain/constants.ts";
import {
	REVISION,
	clearDestinationPending,
	createRepresentativeFixture,
	invokeWithRevision,
	type RepresentativeFixture,
} from "#support/aicore-cli.e2e-harness.ts";

/** The root runtime file. */
const ROOT_FILE = "AGENTS.md";

let fixture: RepresentativeFixture | undefined;

afterEach(async () => {
	await fixture?.dispose();
	fixture = undefined;
});

function argumentsFor(command: string, fixture: RepresentativeFixture): string[] {
	return [
		command,
		"--source",
		fixture.source,
		"--destination",
		fixture.destination,
		"--bindings",
		join(fixture.destination, BINDINGS_RELATIVE_PATH),
		"--source-revision",
		REVISION,
	];
}

/** Enroll the representative tree in one run. */
async function enroll(fixture: RepresentativeFixture): Promise<void> {
	const enrolled = await invokeWithRevision(
		[...argumentsFor("init", fixture), "--editor", "opencode", "--bind-cleared"],
		fixture,
	);
	expect(enrolled.status, `init stderr: ${enrolled.stderr}`).toBe(0);
}

/** Insert a title line above the managed core region. */
function withTitle(content: string, title: string): string {
	return content.replace(/^<!-- core:begin -->/mu, `# ${title}\n\n<!-- core:begin -->`);
}

describe("a root document without an established title", () => {
	test("is not current until its owner places one, and a rename creates no reconciliation", async () => {
		fixture = await createRepresentativeFixture({ agentsBody: "" });
		await enroll(fixture);
		await clearDestinationPending(fixture.destination);

		const rootPath = join(fixture.destination, ROOT_FILE);
		const created = await readFile(rootPath, "utf8");
		expect(created.startsWith("<!-- core:begin -->")).toBe(true);

		// Clearing pending does not make an untitled document current.
		const refused = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(refused.status, `check stderr: ${refused.stderr}\nstdout: ${refused.stdout}`).toBe(1);
		expect(refused.stderr).toMatch(/retired layout: AGENTS\.md \(no document title above the core begin marker\)/u);
		expect(await readFile(rootPath, "utf8")).toContain("no document title above `<!-- core:begin -->`");

		// The owner places the one line the blocker asks for.
		await writeFile(rootPath, withTitle(created, "Fixture project"), "utf8");
		const accepted = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(accepted.status, `check stderr: ${accepted.stderr}`).toBe(0);
		expect(accepted.stdout.trim()).toBe("current");

		// A renamed title is still a valid title: no pending entry, no new demand.
		const renamed = withTitle(created, "Renamed project");
		await writeFile(rootPath, renamed, "utf8");
		const afterRename = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(afterRename.status, `check stderr: ${afterRename.stderr}`).toBe(0);
		expect(afterRename.stdout.trim()).toBe("current");

		const applied = await invokeWithRevision(argumentsFor("apply", fixture), fixture);
		expect(applied.status, `apply stderr: ${applied.stderr}`).toBe(0);
		expect(await readFile(rootPath, "utf8")).toContain("# Renamed project\n\n<!-- core:begin -->");
		const afterApply = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(afterApply.status, `check stderr: ${afterApply.stderr}`).toBe(0);
		expect(afterApply.stdout.trim()).toBe("current");
	});
});

describe("a destination already reconciled under the previous layout", () => {
	test("is refused until the title moves above the core region, and stays current afterwards", async () => {
		fixture = await createRepresentativeFixture();
		await enroll(fixture);
		await clearDestinationPending(fixture.destination);

		const rootPath = join(fixture.destination, ROOT_FILE);
		const delivered = await readFile(rootPath, "utf8");
		expect(delivered.startsWith("# ")).toBe(true);

		// Reproduce the post-reconciliation layout: the managed region has lost its
		// H1 and the project's own title sits inside the project region.
		const misplaced = delivered
			.replace(/^(# .*\n)\n/u, "")
			.replace(/<!-- project:begin -->\n/u, "<!-- project:begin -->\n# Fixture project\n\n");
		await writeFile(rootPath, misplaced, "utf8");

		// The managed region matches, so the remaining local action is the title.
		const upstream = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(upstream.status, `check stderr: ${upstream.stderr}\nstdout: ${upstream.stdout}`).toBe(1);
		expect(upstream.stderr).toMatch(
			/retired layout: AGENTS\.md \(the document title is inside the project region, not above the core begin marker\)/u,
		);

		// A synchronization records the same one-time cleanup and keeps the file.
		const reapplied = await invokeWithRevision(argumentsFor("apply", fixture), fixture);
		expect(reapplied.status, `apply stderr: ${reapplied.stderr}`).toBe(0);
		expect(await readFile(rootPath, "utf8")).toContain("# Fixture project");

		// The owner moves that one line; the destination is then current and stays so.
		await writeFile(rootPath, delivered, "utf8");
		await clearDestinationPending(fixture.destination);
		const moved = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(moved.status, `check stderr: ${moved.stderr}`).toBe(0);
		expect(moved.stdout.trim()).toBe("current");

		const repeated = await invokeWithRevision(argumentsFor("apply", fixture), fixture);
		expect(repeated.status, `apply stderr: ${repeated.stderr}`).toBe(0);
		const stable = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(stable.status, `check stderr: ${stable.stderr}`).toBe(0);
		expect(stable.stdout.trim()).toBe("current");
		expect(await readFile(rootPath, "utf8")).not.toContain("RETIRED METADATA");
	});
});

describe("a markerless document with competing headings", () => {
	test("is never resolved by the tool and is recorded for the owner", async () => {
		fixture = await createRepresentativeFixture({ agentsBody: "# One\n\n# Two\n\nproject notes\n" });
		await enroll(fixture);
		await clearDestinationPending(fixture.destination);

		const rootPath = join(fixture.destination, ROOT_FILE);
		const created = await readFile(rootPath, "utf8");
		// Neither heading was promoted: the project region still holds both.
		expect(created.startsWith("<!-- core:begin -->")).toBe(true);
		expect(created).toContain("<!-- project:begin -->\n# One\n\n# Two\n\nproject notes\n<!-- project:end -->");

		const refused = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(refused.status, `check stderr: ${refused.stderr}\nstdout: ${refused.stdout}`).toBe(1);
		expect(refused.stderr).toMatch(
			/retired layout: AGENTS\.md \(a second document title appears inside the project region\)/u,
		);
		expect(await readFile(rootPath, "utf8")).toContain("delete the duplicate heading there");
	});
});
