# Simplify pull request publication

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-11-30
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-11-30
> **Objective:** Reduce publication context and coordination overhead without weakening correctness.
> **Branch:** docs/pr/simplify-publication-workflow
> **Delivery:** One documentation work unit and a closure commit; user authorized push and PR publication.
> **Runner:** N/A — prose-only changes; targeted static checks and manual scenario walkthroughs.

## Specs

- S1 — Routine publication uses the documented command contract without mandatory implementation-source reads. Acceptance: inspect the workflow instructions and confirm source inspection is conditional on modification, diagnosis or material uncertainty.
- S2 — One effective-ignore preflight covers the delivery's assigned paths and is reusable while relevant conditions remain unchanged, with the authorized-requester fallback when Herald is absent. Acceptance: walk through both executor routes, prospective, ignored, negated and tracked paths and confirm failures stop preparation.
- S3 — Compatible operations and unchanged evidence are reused without weakening fresh mutation or acceptance checks. Acceptance: trace creation, publication and correction and confirm the boundary checks remain.
- S4 — Repeated explanations reference canonical owners while standalone skill runtime requirements and publication correctness remain intact. Acceptance: compare original and candidate obligations and trace both publication stages and adverse cases.

## Tasks

- T1 | S1, S2, S3, S4 | inline (interdependent instruction rewrite) — Cipher 🔓 (Lead Orchestrator) | done | commit: a7c41a01489352ad3216cc26bdb1a193daaec271

## Log

- L1 — User authorized local instruction simplification after PR #241 merge; no commit, push, PR, worktree, external research, runtime experiments, independent review or unrelated suites. Baseline `70800edbcb2de6dfb7e9395053bd94ce9dba52b4`; durable owner `odd/features/pr-publication.md`. Risk: weakened publication correctness or stale identity/ignore evidence; preserve fail-closed checks and fresh mutation and acceptance boundaries. Rollback boundary: this documentation work unit.

Material constraints:

> Preserve one authoritative JSON publication input, deterministic generation and validation, creation and evidence-publication stages, work-specific directories and exclusive creation, both attribution scans, immutable-head and repository identity, complete changed paths including binary and deleted paths, exact persisted-body verification and final live reread, correction freshness and exclusive ownership, truthful evidence and attribution, Herald-only Git/GitHub, and user-only merge. Do not modify schemas, generators, scanners, dependencies, permissions or command interfaces; add no scripts, wrappers, reports, governance or mandatory presentation conventions.

- L2 — Rewrite accounting: original inputs are the four publication instruction files at baseline `70800edbcb2de6dfb7e9395053bd94ce9dba52b4`; candidate is their local diff. Retained: supplied-input provenance and executor authority; independent skill runtime and provisioning; immutable inventory including binary/deleted paths; both stages, exclusive artifacts, attribution scans and exact readback; ownership and factual-correction freshness. Translated: effective-ignore safeguards to the execution owner with the content skill's mandatory pointer; runtime provisioning to the workflow skill; publication ownership and freshness to its sequence and correction owner. Retired by explicit user direction: unconditional utility-source reads; repetitive implementation-layer and isolated-test descriptions, not runtime behavior. No other valid original obligation retired. No durable requirement was added, reworded or retired in `odd/features/pr-publication.md`.
- L3 — Cipher manually walked S1–S4 against the candidate and baseline instructions: routine source reads are conditional; prospective, negated, tracked and failed ignore cases block; unchanged evidence can be reused but a new path or changed condition requires a check; stale head/body or correction baseline blocks and both scans plus final reread remain. Static instructions establish these outcomes, not runtime behavior. R1–R13 of `odd/features/pr-publication.md` remain stated and the directly affected publication safeguards remain present; no runtime execution was authorized. Source-pattern and structural code analysis are inapplicable to this Markdown-only rewrite.
- L4 — The local unit remains in progress because the user prohibited commits; verification at a carrying commit and record closure cannot yet occur. No independent review was authorized.
- L5 — Cipher ran `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks/2026-11-30-simplify-pr-publication.md`: exit 0, `ok`; and `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features/pr-publication.md`: exit 0, `ok`, status `achieved`. These validators check anatomy, not publication behavior. Targeted text search found no remaining unconditional `Read scripts/prepare_pr_evidence.ts` instruction in `.agents/skills`. Self-review is not independent review.
- L6 — 2026-11-30 user reviewed the baseline-to-working-tree diff, accepted the remaining changes and authorized F1: restore the authorized-requester route when Herald is absent, retaining exact-path, prospective, negation, tracking and fail-closed safeguards without granting the skill Git authority; also authorized ODD finalization, commit, push and PR creation. Impact: S2/T1 and its static walkthrough change; S1, S3 and S4 evidence remains applicable. Origin: implementation candidate; escape: author verification. Inspected `.agents/skills/git-pr/SKILL.md` and `.aicore/core/knowledge/pull-request-execution.md`; unrelated utilities and schemas excluded. No identified additional affected edge. Risk: an insufficient fallback could authorize unsafe artifact writes; verify both routes against the common preflight before closure.
- L7 — F1 fixed in `.agents/skills/git-pr/SKILL.md` step 4. Cipher manually reread that step and the preflight owner: Herald and authorized-requester routes both apply the exact-path, prospective, negation, tracked-path and fail-closed requirements, and the skill retains no Git authority. Normal case: successful unchanged preflight is reusable; adverse cases: tracked, negated-to-unignored, denied, failed or inconclusive paths block until a fresh successful check. This is static self-review, not runtime execution or independent review. The original fallback obligation is retained, correcting L2's incomplete accounting; no additional obligation retired.
- L8 — Close: S1–S4 and F1 verified by the static walkthroughs at work-unit commit `a7c41a01489352ad3216cc26bdb1a193daaec271`; original and corrected obligations are accounted for in L2 and L7. No independent review was requested; the user reviewed the earlier working-tree diff and accepted it subject to F1. Cipher ran `node .agents/skills/odd-workflow/scripts/retirement_check.ts odd/tasks`: exit 0, zero eligible records. No functional durable requirement changed.
