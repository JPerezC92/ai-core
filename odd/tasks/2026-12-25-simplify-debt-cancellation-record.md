# Simplify the record of a cancelled debt

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-25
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

- T1 | S1, S2, S3 | inline (two coupled prose edits) — Cipher 🔓 (Lead Orchestrator) | done | commit: 000a3ec

## Obligation accounting

| Original obligation | Disposition | New owner and rationale |
| --- | --- | --- |
| Only an explicit user decision cancels an open debt without meeting its criteria | Retained | Cancellation rule and R3, now also covering several debts at once. |
| Cancellation is not resolution or clearance | Retained | Cancellation rule and R3. |
| Preserve the user decision before removing the entry | Retained | The governing change record names it. |
| Preserve unmet criteria and supporting evidence in the governing record | Translated | The record names each ID plus the commit and register path; Git history holds the full entry. Approved by the user (L1). |
| Include the cancellation and its evidence in the authorized delivery | Translated | The delivery includes the cancellation and those references. |
| Resolved debts keep their resolution-evidence requirement | Retained | Cancellation rule and the retirement rule. |
| No review beyond ordinary change checks | Stated | Makes explicit that cancellation adds no review step. |

## Log

- L1 — Authorization: the user approved the proposed wording for the cancellation rule and R3, which comes from the review of cancelled debt `DEBT-064`, and asked to implement it. No code or `.opencode/` change; no new tool, review or workflow step.
- L2 — Retirement: ten eligible closed records were deleted at `e695c95` after a search by name found no other references; verdict: done.
- L3 — Walkthrough at `000a3ec`: a cancellation naming the decision, `DEBT-064`, commit `8cd5b70` and path `.aicore/core/knowledge/debt.md` satisfies the rule, and that commit returns the full entry; a removal claimed as resolved with no evidence fails the retirement rule; verdict: S1–S3 hold, R3 stays ticked.
- L4 — Verification at `000a3ec`: `pnpm verify`, both ODD validators, `pnpm --dir cli/aicore test` (162 tests) and the Markdown text check exited 0; no executable test applies to the prose rule itself. No independent review was requested.
- L5 — Close: 2026-12-25. Disposition: completed; delivery is one pull request from this branch, without merging.
