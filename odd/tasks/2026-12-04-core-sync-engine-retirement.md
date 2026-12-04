# Core Sync engine retirement

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-04
> **Objective:** Remove the retired synchronization engine and its shared-ownership machinery so the codebase carries only the exclusive-ownership implementation.
> **Branch:** `refactor/core/exclusive-ownership`
> **Delivery:** Work-unit commits on the current branch: dead-engine removal, reconcile removal, schema narrowing, blocker removal. No pull request yet.
> **Runner:** pnpm verify:full

## Specs

- S1 — The application modules that implemented the mode-based engine, and their unit specs, are removed; nothing reachable imports them. Acceptance: search the source for their module names and find no import.
- S2 — The `reconcile` command and its content-classification operation are removed from the CLI surface, its usage text and its parser. Acceptance: run the CLI with `reconcile` and observe it is refused as an unknown command.
- S3 — The clearance registry accepts only whole-file and merge rows: `region`, `region_files` and `role` are refused as malformed input. Acceptance: parse a registry declaring `region` and observe the refusal.
- S4 — The destination inventory carries only the revision, editor, exclusions and managed bindings; `pending` and `root` are no longer part of the schema. Acceptance: load an inventory carrying `pending` and observe the schema ignores it, then save and observe it is gone.
- S5 — The reconciliation-blocker machinery is removed from the domain ports, the filesystem layout adapter and the domain rules. Acceptance: search the source for its operations and find none.
- S6 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1 | inline (deletion of unreachable modules) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T2 | S2 | inline (command and parser surface) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T3 | S3 | inline (registry schema narrowing) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T4 | S4 | inline (inventory schema narrowing) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T5 | S5 | inline (blocker machinery removal) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T6 | S6 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending

## Log

- L1 — 2026-12-04 — Record created after the user asked whether the implementation was finished and the answer was no: the accepted task was closed, but the retired engine, the `reconcile` command, the region-mode schema and the blocker machinery remained in the tree. Pointer: this record.
