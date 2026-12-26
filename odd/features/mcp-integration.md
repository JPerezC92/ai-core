# MCP integration

How AICore configures, distributes, restricts and verifies Model Context Protocol (MCP) server integrations across platforms: portable command forms without platform-shell prefixes, distribution filtering and editor scope, privacy and credential boundaries, permission restrictions and automated Windows launch verification.

**Status:** partial

## Requirements

- [ ] R1 — Every MCP registration this repository resolves through npm starts from the same configured command form on Linux and on Windows, including where the package manager's executable is a platform-specific shim.
- [x] R2 — A local MCP registration names the program to execute and its arguments, and never prefixes a platform shell (`cmd /c`, `sh -c`, `powershell -Command`) in front of that program, because the editor resolves a platform shim itself and a shell that exists on one platform does not exist on the other.
- [x] R3 — The portable launch form, the reason for it and the failure a shell prefix produces are documented where a person editing a registration reads: the tooling provisioning owner and the adoption documentation.
- [x] R4 — A registration whose launcher needs provisioning beyond the checkout states that prerequisite where the launch rule is documented, so a reader knows what their own environment must provide and can tell that requirement apart from the form the repository guarantees.
- [x] R5 — Only portable, cleared MCP server registrations are distributed to OpenCode destinations; source-only or retired registrations declared in `omit_mcp_servers` are omitted on merge, and Cursor enrollment delivers no MCP configuration.
- [x] R6 — Distributed MCP server registrations preserve privacy and credential controls — `memories` suppresses global-guidance postinstall (`MEMORIES_SKIP_POSTINSTALL=1`), `chrome-devtools` disables usage statistics, performance CrUX reporting and update checks, and `semgrep` disables metrics and OpenTelemetry (`SEMGREP_SEND_METRICS=off`, `OTEL_SDK_DISABLED=true`) — while remote credentials resolve from destination-local secret files (`{file:../.secrets/...}`) rather than being committed inline.
- [x] R7 — Continuous integration checks every enabled local MCP registration on a Windows host, rejecting any platform-shell prefix and verifying an MCP `initialize` exchange for each enabled `npx`-launched registration while reporting non-`npx` launchers as not exercised rather than verified.
- [x] R8 — High-risk browser automation and remote-platform MCP capabilities stay denied in the distributed OpenCode permission policy (`chrome-devtools` script evaluation, dialogs, heap snapshots and screencasts; `semgrep` supply-chain and platform findings), while `chrome-devtools` file upload is allowed so an agent can attach files through the authenticated Chrome UI; local and read-only analysis stays available without otherwise widening execution authority.
