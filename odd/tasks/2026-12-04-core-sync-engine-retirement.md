# Core Sync engine retirement

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-04
> **Closed:** 2026-12-04
> **Disposition:** completed
> **Objective:** Remove the retired synchronization engine and its shared-ownership machinery so the codebase carries only the exclusive-ownership implementation.
> **Branch:** `refactor/core/exclusive-ownership`
> **Delivery:** Seven work-unit commits on the current branch: dead-engine removal, reconcile removal, registry narrowing, inventory narrowing, blocker removal, residual-vocabulary sweep, and this closure. No pull request yet.
> **Runner:** pnpm verify:full

## Specs

- S1 — The modules that implemented the mode-based engine and shared-region rendering, and their unit specs, are removed; nothing reachable imports them. Acceptance: search the source for their module names and find no import, and observe that no region, marker or frontmatter module remains in the tree.
- S2 — The `reconcile` command and its content-classification operation are removed from the CLI surface, its usage text and its parser. Acceptance: run the CLI with `reconcile` and observe it is refused as an unknown command.
- S3 — The clearance registry accepts only whole-file and merge rows: `region`, `region_files` and `role` are refused as malformed input. Acceptance: parse a registry declaring `region` and observe the refusal.
- S4 — The destination inventory carries only the revision, editor, exclusions and managed bindings; `pending` and `root` are no longer part of the schema. Acceptance: load an inventory carrying `pending` and observe the schema ignores it, then save and observe it is gone.
- S5 — The reconciliation-blocker machinery is removed from the domain ports, the filesystem layout adapter, the domain rules and the shipped diagnostic text. Acceptance: search the source for its operations, constants and operator-facing wording and find none.
- S6 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1 | inline (deletion of unreachable modules) — Cipher 🔓 (Lead Orchestrator) | done | commit: 350bdb8
- T2 | S2 | inline (command and parser surface) — Cipher 🔓 (Lead Orchestrator) | done | commit: a1b040f
- T3 | S3 | inline (registry schema narrowing) — Cipher 🔓 (Lead Orchestrator) | done | commit: 7d91e81
- T4 | S4 | inline (inventory schema narrowing) — Cipher 🔓 (Lead Orchestrator) | done | commit: 646ef69
- T5 | S5 | inline (blocker machinery removal) — Cipher 🔓 (Lead Orchestrator) | done | commit: 0ae014d
- T6 | S6 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | done | commit: c0a643d
- T7 | S1, S5 | inline (residual region and declaration vocabulary) — Cipher 🔓 (Lead Orchestrator) | done | commit: c0a643d

## Log

- L1 — 2026-12-04 — Record created after the user asked whether the implementation was finished and the answer was no: the accepted task was closed, but the retired engine, the `reconcile` command, the region-mode schema and the blocker machinery remained in the tree. Pointer: this record.
- L2 — 2026-12-04 — Spec correction after T4. Verifying S1 and S5 at the delivered tree showed the requirements were stated too narrowly: the region parsing, marker and frontmatter modules were still present though unreachable from production code, their two integration specs exercised only that dead code, `src/domain/synchronization/constants.ts` still exported the shipped blocker body and region markers, the write-target rule carried an inert implicit-root and non-region vocabulary, the CLI still accepted declaration-only `init` flags that no operation read, and one operator message still described region files and a `pending:` list. S1 and S5 were reworded to cover those surfaces and T7 was added for the sweep; no other spec changed. Dated correction, same day. Pointer: `c0a643d`.
- L3 — Close: every spec verified at `c0a643d`: no region, marker or frontmatter module remains and nothing imports them (S1); `reconcile` is absent from the command table and parser (S2); `parseClearanceDocument` declares only `mode`, `editors` and `omit_mcp_servers` per record (S3); the inventory schema is `schema`, `core_revision`, `editor`, `exclude` and `bindings` (S4); no blocker operation, constant or operator wording remains in `cli/aicore/src` (S5); `pnpm verify:full` passed — format check 422 files with no fixes, `oxlint` with no diagnostics, every workspace typecheck, 140 unit and 10 end-to-end CLI tests plus all skill and MCP suites (S6). No independent review was requested, so no verdict is claimed; verification is automated checks plus self-review. Pointer: `c0a643d`, `odd/features/core-synchronization.md`.
