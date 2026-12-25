# Simplify the record of a cancelled debt

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-25
> **Objective:** Let a user-directed debt cancellation cite the removed register entries instead of copying their criteria and evidence.
> **Branch:** docs/core/reference-cancelled-debt-entries
> **Delivery:** One branch and one pull request against `origin/main`, without merging; task-record retirement rides in its own commit.
> **Runner:** `pnpm verify`, `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` and `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`.

## Specs

- S1 — Cancelling open debts requires the governing change record to name the user's decision, each cancelled ID, and the commit from which the entries are removed with their register path, without repeating criteria or evidence. Acceptance: read the cancellation rule and walk through a cancellation that carries only those references; the rule accepts it.
- S2 — Cancellation is never resolution, and resolved debts keep their evidence requirement. Acceptance: walk through a removal claimed as resolved with no resolution evidence; the rule rejects it.
- S3 — The accepted-debt-register requirement R3 states the same cancellation behavior. Acceptance: compare R3 with the rule; both name the same three items and R3 stays ticked.

## Tasks

- T1 | S1, S2, S3 | inline (two coupled prose edits) — Cipher 🔓 (Lead Orchestrator) | in progress | commit: pending

## Log

- L1 — Authorization: the user approved the proposed wording for the cancellation rule and R3, which comes from the review of cancelled debt `DEBT-064`, and asked to implement it. No code or `.opencode/` change; no new tool, review or workflow step.
