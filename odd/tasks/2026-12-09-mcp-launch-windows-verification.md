# MCP launch Windows verification

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-09
> **Objective:** Every enabled npm-published MCP registration this project configures is proven to start on a real Windows host by an automated check, so the claim stops resting on reading the editor's spawner source.
> **Branch:** ci/mcp/launch-windows-verification
> **Delivery:** Three commits on one branch — (1) the automated Windows verification and the tracked probe it runs, (2) the launch-rule documentation and the durable feature requirements this evidence establishes, (3) the record closure. Rollback is a single revert of commit 1, which removes the workflow and the probe and leaves the tracked configuration untouched.
> **Runner:** `node scripts/verify-mcp-launch.mjs` locally (invariant over the tracked configuration, plus the handshake where the platform provides the executable) and the `windows-latest` job of `.github/workflows/mcp-launch-windows.yml` for the Windows guarantee, which no local command can establish.

## Specs

- S1 — An automated check on a Windows host starts every enabled npm-published MCP registration this project configures and completes one MCP `initialize` exchange with each, using the tracked configuration unchanged. Acceptance: run the Windows workflow on this change and observe the job succeed with an `initialize` result reported for every enabled npm-published registration.
- S2 — The check fails when a registration prefixes its executable with a platform shell, so the portable-form rule is enforced by the check rather than observed once by a person. Acceptance: run the check against a configuration whose command array begins with `cmd` and observe it report a failure naming that registration and a non-zero exit.
- S3 — A registration this check does not exercise, or one whose executable the host does not provide, is reported with its own reason and is never counted as verified. Acceptance: run the check and observe every registration outside the exercised launch form, and every one whose executable is absent, listed with its reason, while the verified set contains only registrations that completed the exchange.

## Tasks

- T1 | S1, S2, S3 | inline (one coherent slice: the probe and the workflow that runs it, plus the local invariant run) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T2 | S1 | inline (documentation owner of the launch rule; no separate implementation) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending

## Log

- L1 — Authorized work. PR #258 merged as squash `8f00b2c0d9b6080df630dd3ba06265000e6d8ef0` and the merged branch cleaned up. The user then asked for the GitHub-hosted Windows verification this project had proposed as the follow-up, after asking whether a library or a local test could establish the same thing. Neither can: `podman` 6.2.1 on this Linux host cannot run Windows containers at all (`docs.podman.io`: "containers are Linux — containers do not run on any other OS because containers' core functionality are tied to the Linux kernel"), and emulating the platform with Wine would produce evidence about the emulator. `mcp-server-launch` R1 therefore stays unticked until this change verifies it.
- L2 — Scope decision: the repository had no `.github` directory, so this change introduces its first workflow rather than extending existing CI. The probe is tracked because `output/` is gitignored and a gitignored artifact can never be the source of a durable requirement.
- L3 — Scope correction, user-authorized. The check exercises only the npm-published (`npx`) launch form, because that is the form whose on-disk shape differs per platform and which the previous change fixed; a `uvx` registration pulls a Python toolchain and a `node` registration depends on that package's own install, so exercising them would measure those dependencies rather than the launch form. The invariant is still applied to every enabled registration. The user authorized reformulating `mcp-server-launch` R1, which promised Windows startup for every registration and was therefore never verifiable from this repository, and rejected framing the rest as "the user must read the guides". The documentation boundary is the repository's, not one developer's machine: the Windows evidence rests on the GitHub-hosted runner and is reproducible from any clone, while which launchers are provisioned on a given machine stays that machine's own state and is documented as a prerequisite.
