/**
 * End to end: a destination's own obsolete structure, through the assembled CLI.
 *
 * One behavioral concern — a destination that still carries retired layout is not
 * current, even after its managed core region matches and after its own pending
 * list has been cleared. The cleanup is the destination owner's one-time edit, so
 * the check reports it and writes no payload; once the structure is gone, the same
 * check reports `current` and a repeat synchronization does not bring the
 * destination back into pending.
 *
 * Level: entry point. Both cases invoke the assembled command over a disposable
 * source and destination, so the exit status and the reported text are the ones an
 * operator sees.
 */

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { BINDINGS_RELATIVE_PATH } from "#domain/constants.ts";
import { YamlBindingsStore } from "#infrastructure/synchronization/bindings-store.ts";
import {
	REVISION,
	createRepresentativeFixture,
	invokeWithRevision,
	type RepresentativeFixture,
} from "#support/aicore-cli.e2e-harness.ts";

/** The root runtime file the retired pre-core content sits above. */
const ROOT_FILE = "AGENTS.md";

/** One distributed agent definition. */
const AGENT_FILE = ".opencode/agents/herald.md";

/** Obsolete content a legacy destination copy would still carry above the core. */
const PRE_CORE_CONTENT = "# Old title\n\n> **Local version:** 1.0.0\n\n";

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

/** Enroll the representative tree in one run and return the destination. */
async function enroll(fixture: RepresentativeFixture): Promise<void> {
	const enrolled = await invokeWithRevision(
		[...argumentsFor("init", fixture), "--editor", "opencode", "--bind-cleared"],
		fixture,
	);
	expect(enrolled.status, `init stderr: ${enrolled.stderr}`).toBe(0);
}

/**
 * Clear the destination's own pending list the way its owner would.
 *
 * The enrollment leaves initialized region destinations in `pending`; this case
 * needs the pending decision already made so the retired-layout failure is the
 * only thing that can refuse currency.
 */
async function clearPending(destination: string): Promise<void> {
	const store = new YamlBindingsStore();
	const path = join(destination, BINDINGS_RELATIVE_PATH);
	const document = await store.load(path);
	expect(document, "the enrolled destination carries no readable bindings document").not.toBeNull();
	await store.save(path, { ...document!, pending: [] });
}

describe("a destination that still carries outdated structure", () => {
	test("check refuses it after pending is cleared, and accepts it once the structure is gone", async () => {
		fixture = await createRepresentativeFixture();
		await enroll(fixture);
		await clearPending(fixture.destination);

		// The destination is clean before anything is introduced, so the refusal
		// below is the retired layout itself, not leftover pending state.
		const clean = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(clean.status, `check stderr: ${clean.stderr}`).toBe(0);
		expect(clean.stdout.trim()).toBe("current");

		const rootPath = join(fixture.destination, ROOT_FILE);
		const delivered = await readFile(rootPath, "utf8");
		await writeFile(rootPath, `${PRE_CORE_CONTENT}${delivered}`, "utf8");

		// The cleared pending list does not make the destination current, and the
		// reason is the destination's own retired layout.
		const refused = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(refused.status, `check stderr: ${refused.stderr}\nstdout: ${refused.stdout}`).toBe(1);
		expect(refused.stderr).toMatch(
			new RegExp(`retired layout: ${ROOT_FILE} \\(content above the core begin marker\\)`, "u"),
		);
		expect(refused.stderr).toMatch(/not current until this project reconciles it/u);

		// The destination owner removes the obsolete content; the managed regions
		// stay exactly as they were.
		await writeFile(rootPath, delivered, "utf8");
		const accepted = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(accepted.status, `check stderr: ${accepted.stderr}`).toBe(0);
		expect(accepted.stdout.trim()).toBe("current");

		// A repeat synchronization is one-shot: the cleaned destination is not put
		// back into pending, and the blocker no longer advertises the cleanup.
		const reapplied = await invokeWithRevision(argumentsFor("apply", fixture), fixture);
		expect(reapplied.status, `apply stderr: ${reapplied.stderr}`).toBe(0);
		const afterApply = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(afterApply.status, `check stderr: ${afterApply.stderr}`).toBe(0);
		expect(await readFile(rootPath, "utf8")).not.toContain("RETIRED METADATA");
	});

	test("a retired frontmatter key on an agent definition blocks currency", async () => {
		fixture = await createRepresentativeFixture();
		await enroll(fixture);
		await clearPending(fixture.destination);

		const agentPath = join(fixture.destination, AGENT_FILE);
		const delivered = await readFile(agentPath, "utf8");
		expect(delivered.startsWith("---\n")).toBe(true);
		await writeFile(agentPath, delivered.replace("---\n", "---\nversion: 1.0.0\n"), "utf8");

		const refused = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(refused.status, `check stderr: ${refused.stderr}\nstdout: ${refused.stdout}`).toBe(1);
		expect(refused.stderr).toContain(`retired layout: ${AGENT_FILE} (retired frontmatter keys: version)`);

		await writeFile(agentPath, delivered, "utf8");
		const accepted = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(accepted.status, `check stderr: ${accepted.stderr}`).toBe(0);
		expect(accepted.stdout.trim()).toBe("current");
	});

	test("two affected files are both recorded, and a partial cleanup still blocks", async () => {
		fixture = await createRepresentativeFixture();
		await enroll(fixture);
		await clearPending(fixture.destination);

		// Two managed files owe a cleanup in the same destination: the root's
		// pre-core content and an agent definition's retired keys.
		const delivered = new Map([
			[ROOT_FILE, await readFile(join(fixture.destination, ROOT_FILE), "utf8")],
			[AGENT_FILE, await readFile(join(fixture.destination, AGENT_FILE), "utf8")],
		]);
		const damaged = new Map([
			[ROOT_FILE, `${PRE_CORE_CONTENT}${delivered.get(ROOT_FILE) ?? ""}`],
			[
				AGENT_FILE,
				(delivered.get(AGENT_FILE) ?? "").replace("---\n", "---\nversion: 1.0.0\nlocal-version: 2.0.0\n"),
			],
		]);
		for (const [path, text] of damaged) {
			await writeFile(join(fixture.destination, path), text, "utf8");
		}

		// A synchronization records both affected destinations, each once, and the
		// destination owner clears that list before the cleanup is done.
		const reapplied = await invokeWithRevision(argumentsFor("apply", fixture), fixture);
		expect(reapplied.status, `apply stderr: ${reapplied.stderr}`).toBe(0);
		const recorded = await new YamlBindingsStore().load(join(fixture.destination, BINDINGS_RELATIVE_PATH));
		expect(recorded?.pending).toEqual(expect.arrayContaining([ROOT_FILE, AGENT_FILE]));
		await clearPending(fixture.destination);

		// One run names one condition, so the report stays a single drift line.
		const first = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(first.status, `check stderr: ${first.stderr}`).toBe(1);
		const named = /retired layout: (\S+)/u.exec(first.stderr)?.[1] ?? "";
		expect([ROOT_FILE, AGENT_FILE]).toContain(named);

		// A partial cleanup is not acceptance: the other file still blocks, so an
		// interrupted reconciliation resumes at the condition it left behind.
		const other = named === ROOT_FILE ? AGENT_FILE : ROOT_FILE;
		await writeFile(join(fixture.destination, named), delivered.get(named) ?? "", "utf8");
		const resumed = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(resumed.status, `check stderr: ${resumed.stderr}`).toBe(1);
		expect(resumed.stderr).toContain(`retired layout: ${other} `);

		await writeFile(join(fixture.destination, other), delivered.get(other) ?? "", "utf8");
		const accepted = await invokeWithRevision(argumentsFor("check", fixture), fixture);
		expect(accepted.status, `check stderr: ${accepted.stderr}`).toBe(0);
		expect(accepted.stdout.trim()).toBe("current");
	});
});
