# Adoption collision confirmation

> **Status:** active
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

- T1 | S1, S4 | inline (engine and report behavior) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T2 | S2, S3 | inline (confirmation and inventory recording) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T3 | S5 | inline (operator documentation) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending

## Log

- L1 — User authorization: "Sí, por favor, hagámoslo", after the requirement "si hay alguna colisión... se haga un listado y se informe al usuario... nunca pedí bloquear totalmente la adopción". The durable feature currently encodes blocking in R27–R30; this record corrects it.
