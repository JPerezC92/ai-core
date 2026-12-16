import { spawnSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GitBoundaryError, GitReader } from "#scripts/pr_verification/infrastructure/git_reader.ts";
import { createTruncatedNumstatPayload, createTruncatedStatusPayload } from "#tests/support/git-repository-fixtures.ts";

vi.mock("node:child_process", () => ({ spawnSync: vi.fn() }));

beforeEach(() => {
	vi.clearAllMocks();
});

describe("the Git reader invocation and boundary failures", () => {
	it("passes core.longpaths=true before every Git subcommand with shell disabled and optional locks off", () => {
		vi.mocked(spawnSync).mockReturnValueOnce({
			pid: 1,
			output: [null, Buffer.from("content\n"), Buffer.alloc(0)],
			stdout: Buffer.from("content\n"),
			stderr: Buffer.alloc(0),
			status: 0,
			signal: null,
		});

		const output = new GitReader().readFile("HEAD", "docs/file.md");

		expect(output).toBe("content\n");
		expect(spawnSync).toHaveBeenCalledTimes(1);
		expect(spawnSync).toHaveBeenCalledWith(
			"git",
			["-c", "core.longpaths=true", "show", "HEAD:docs/file.md"],
			expect.objectContaining({
				shell: false,
				env: expect.objectContaining({ GIT_OPTIONAL_LOCKS: "0" }),
			}),
		);
	});

	it("rejects a truncated name-status payload instead of returning a partial path", () => {
		vi.mocked(spawnSync).mockReturnValueOnce({
			pid: 1,
			output: [null, Buffer.from(createTruncatedStatusPayload()), Buffer.alloc(0)],
			stdout: Buffer.from(createTruncatedStatusPayload()),
			stderr: Buffer.alloc(0),
			status: 0,
			signal: null,
		});

		expect(() => new GitReader().listDeletedPaths("base", "head")).toThrow(GitBoundaryError);
	});

	it("rejects a truncated numstat payload instead of classifying a partial path", () => {
		vi.mocked(spawnSync).mockReturnValue({
			pid: 1,
			output: [null, Buffer.from(createTruncatedNumstatPayload()), Buffer.alloc(0)],
			stdout: Buffer.from(createTruncatedNumstatPayload()),
			stderr: Buffer.alloc(0),
			status: 0,
			signal: null,
		});

		expect(() => new GitReader().listBinaryPaths("base", "head")).toThrow(GitBoundaryError);
		expect(() => new GitReader().listBinaryPaths("base", "head")).toThrow("git numstat output was malformed");
	});
});
