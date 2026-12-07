# Adoption collision confirmation

> **Status:** closed
> **Closed:** 2026-12-06
> **Disposition:** completed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-06
> **Objective:** Inform and confirm an ownership collision instead of blocking adoption.
> **Branch:** feat/core-sync/adoption-confirmation
> **Delivery:** One engine work unit with its tests and the operator documentation it changes.
> **Runner:** `pnpm --dir cli/aicore test`

## Specs

- S1 — A run that finds existing files at desired paths lists them and asks for confirmation instead of blocking. Acceptance: run against a destination that holds an existing desired file and observe the list and the yes/no question; no distribution operation happens before the answer.
- S2 — A confirmed adoption replaces the existing files, records those paths as Core-owned, and completes the run. Acceptance: answer yes and observe the files replaced and the inventory recording those paths.
- S3 — A declined or non-interactive adoption writes nothing and leaves the files and the inventory unchanged. Acceptance: answer no or run without a terminal and observe no file or inventory change.
- S4 — A collision list longer than the configured threshold is written to a destination-local report and the terminal shows the count and the report path; a shorter list is shown in the terminal. Acceptance: run with more and with fewer than the threshold and observe the report or the terminal list.
- S5 — The adoption behavior is stated in the operator documentation. Acceptance: read the adoption, ownership and core-sync sections and find the confirmed-adoption rule.

## Tasks

- T1 | S1, S4 | inline (engine and report behavior) — Cipher 🔓 (Lead Orchestrator) | done | commit: 5f7c326f8aa3148c18f59b3cac1f41d4965589c6
- T2 | S2, S3 | inline (confirmation and inventory recording) — Cipher 🔓 (Lead Orchestrator) | done | commit: 5f7c326f8aa3148c18f59b3cac1f41d4965589c6
- T3 | S5 | inline (operator documentation) — Cipher 🔓 (Lead Orchestrator) | done | commit: 5f7c326f8aa3148c18f59b3cac1f41d4965589c6

## Log

- L1 — User authorization: "Sí, por favor, hagámoslo", after the requirement "si hay alguna colisión... se haga un listado y se informe al usuario... nunca pedí bloquear totalmente la adopción". The durable feature encoded blocking in R27–R30; this record corrects it.
- L2 — Implementation delivered: the engine lists collisions and asks for adoption; confirming re-plans with the colliding paths as managed, replaces them and records the inventory; declining or a non-interactive run writes nothing. A list above the threshold is written to `.aicore/sync-report.md`. Verification: `pnpm --dir cli/aicore test` 24 files, 148 passed, 1 skipped; `pnpm --dir cli/aicore test:e2e` 5 files, 9 passed; `pnpm verify` green; `validate_feature_file.ts` reports achieved and `validate_feature.ts` reports ok. Pointer: commit `5f7c326f8aa3148c18f59b3cac1f41d4965589c6` and `odd/features/core-synchronization.md`.
- L3 — Risk: confirmed adoption replaces existing files in the destination. Failure mode: an operator confirms without realising the current content is discarded. Mitigation: the full list is shown or written to the report before the question, the default answer is no, and a non-interactive run writes nothing. Residual risk accepted by the user's explicit authorization. Self-assessment against the named failure mode: the threshold path and the short-list path both present the affected paths before the question; no unattended write is possible.
- L4 — Close: S1–S5 are delivered against commit `5f7c326f8aa3148c18f59b3cac1f41d4965589c6`; the feature requirements R27–R32 were reworded, re-verified and ticked, and the operator documentation was updated. Pointer: this record and the commit.
