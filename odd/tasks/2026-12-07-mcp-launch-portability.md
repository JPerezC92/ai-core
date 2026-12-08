# MCP launch portability

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-07
> **Objective:** Every MCP server this project registers starts from one configured command form on Linux and on Windows, and the rule that produces that form is documented where a registration is written.
> **Branch:** fix/mcp-portable-launch
> **Delivery:** Two work-unit commits on one branch — (1) the portable launch form in the tracked OpenCode configuration, the two documentation owners that state the rule, this record and the durable feature file, (2) the standing retirement deletions. Rollback is a single revert of commit 1, which restores the previous per-server commands and removes the rule.
> **Runner:** `node output/mcp-launch-probe.mjs` (MCP `initialize` handshake over each enabled `npx` registration) and `node -e "<JSONC parse + command-form invariant>"` as recorded under `## Log`

## Specs

- S1 — Every enabled MCP registration this repository launches from an npm package starts on Linux from its configured command, with no platform shell prefix in the command array. Exact symptom reported by the user: the tracked `chrome-devtools` registration begins `["cmd","/c","npx",…]`, and `cmd` does not exist on this Linux host. Acceptance: run each enabled `npx`-form registration and observe an MCP `initialize` result; parse the configuration and observe no `command` array whose executable is `cmd`, `cmd.exe`, `sh`, `bash` or `powershell` before `npx`.
- S2 — The same registrations start on Windows, where `npx` is a `.cmd` shim a plain spawn cannot execute. Acceptance: read the editor's process spawner and the shim-resolution module it delegates to; the configured `npx` executable is resolved to its `.cmd` shim and launched through the Windows command processor by the editor, with no prefix in the configuration. No Windows host is available in this checkout, so execution there is recorded as a stated limitation rather than claimed.
- S3 — The documentation states the portable registration rule, the reason for it and the failure it prevents, at the owner a person editing a registration reads. Acceptance: read `docs/tooling.md` → `## Launch and privacy boundaries` and `README.md` → `## Using it in another project`; both state the plain-executable form and that a platform shell prefix is never used, and the tracked configuration follows the rule they state.

## Tasks

- T1 | S1, S2 | inline (one coherent configuration slice; the launch form and its two platform guarantees ship together) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T2 | S3 | inline (documentation owners of the rule; no separate implementation) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending

## Log

- L1 — Authorized work. The user reported that this project's MCP registrations carry Windows-era launch commands and now fail on Linux, supplied `/home/jperez/Projects/projects-personal-tismart/tismart-support` as a project that solved it, asked for verification that solution is correct, and required that the missing guidance be documented and made distributable because the omission is this project's own.
- L2 — Verified the supplied solution: `mcp-servers/scripts/launch-npx.mjs` in that checkout spawns `npx` directly and routes it through `ComSpec` only when `process.platform === "win32"`, and its three registrations call it with the same package pins this project uses. It is correct in effect but unnecessary here: this checkout's editor (opencode v2.4.5) spawns every local process through `cross-spawn` (`packages/util/src/cross-spawn-spawner.ts` at tag `v2.4.5`), and `cross-spawn` resolves a PATH `npx` to its `.cmd` shim and re-launches it as `cmd.exe /d /s /c "<escaped command line>"` on `win32` only (`cross-spawn@7.0.6 lib/parse.js`). The editor therefore already performs exactly what the launcher re-implements, so a pointer-free plain command form is sufficient and adds no distributed file or relative-path coupling. Adopting the launcher would also hard-code a destination-relative script path into every enrolled project.
- L3 — Retirement check at task start: `node .agents/skills/odd-workflow/scripts/retirement_check.ts odd/tasks` reports 16 candidates of 27 records. A durable-surface search for every candidate name over `.aicore`, `.agents`, `docs`, `odd/features`, `README.md` and `AGENTS.md` returned no reference, so none is retained for an evidenced dependency.
