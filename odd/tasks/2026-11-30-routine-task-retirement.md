# Routine task retirement

> **Status:** closed
> **Closed:** 2026-11-30
> **Disposition:** completed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-11-30
> **Objective:** Run safeguarded task retirement routinely at authorized tracked ODD task start and retire currently eligible records.
> **Branch:** chore/odd/routine-task-retirement
> **Delivery:** Dedicated primary-checkout task branch; coherent implementation and closure commits, then authorized push and PR publication.
> **Runner:** node .agents/skills/odd-workflow/scripts/retirement_check.ts odd/tasks

## Specs

- S1 — Authorized new tracked ODD tasks run retirement after bootstrap and repository preparation, without repeated closure checks when current; small and read-only work do not trigger it, and resuming or reopening an already-published PR defers unrelated retirement to the next eligible new task. Acceptance: walk through new, resumed, published, local-only, small and read-only scenarios against the revised instructions.
- S2 — Retirement preserves existing eligibility, evidence, dependency and Git recoverability safeguards and keeps validators and the report read-only. Acceptance: inspect the instructions and report against these safeguards.
- S3 — All currently eligible records satisfying preservation safeguards are removed together on the dedicated branch, with unrelated changes preserved. Acceptance: compare the eligibility report and consolidated preservation evidence to Herald's deletion result.
- S4 — Shared instructions remain destination-neutral and distributed through existing Core Sync, without new agents, automation, dependencies, permissions or approval gates. Acceptance: inspect changed instructions and distribution bindings.

## Tasks

- T1 | S1, S2, S4 | inline (shared workflow authoring) — Cipher 🔓 (Lead Orchestrator) | done | commit: 524c159514bfb6f3d780fcf30ca608d241fca12f
- T2 | S3 | inline (no candidates required Herald deletion) — Cipher 🔓 (Lead Orchestrator) | done | commit: 524c159514bfb6f3d780fcf30ca608d241fca12f

## Log

- L1 — User authorized routine retirement and current eligible-record cleanup; no worktree, commit, push, PR, independent review or external research. Risk: deletion of records requires validation, recoverability and dependency safeguards. Material constraints:

```text
Never retire:
- Active or recently closed records.
- Records with invalid, ambiguous or missing closure metadata.
- Structurally invalid or genuinely unreadable records.
- Records whose required evidence cannot be recovered or whose material durable dependencies remain unresolved.
- Anything under `odd/features/`.

Confirm committed-record recoverability through Git and preserve unrelated local changes.

Use consolidated reference checks and existing closure evidence. Inspect specific dependencies only when identified.

Do not repeat historical implementation audits or treat historical references as active dependencies by default.
```

- L2 — Herald verified PR #243 merged and prepared baseline c1a6317b4be3aa5d531e22895c662eb186051f1d; no merged refs or linked worktrees needed removal. Cipher ran `node .agents/skills/odd-workflow/scripts/retirement_check.ts odd/tasks`: 0 candidates of 43 records, all retained; expected candidates only after seven complete days, observed none. No candidate dependencies or recoverability checks apply.
- L3 — Cipher's manual walkthrough of the changed workflow and skill: new authorized and local-only tasks check after bootstrap/preparation; resume reuses valid evidence or checks if missing; closure does not repeat a completed check; read-only and unauthorized requests do not check; invalid or unrecoverable records remain protected. Expected and observed behavior match in `.aicore/core/knowledge/agent-workflow.md` and `.agents/skills/odd-workflow/SKILL.md`. No executable RED applies to instruction-only timing changes; checker behavior is unchanged. Durable requirement `odd/features/organic-driven-development.md` R29 reworded and verified by this walkthrough.
- L4 — Instruction accounting: original inputs were the baseline workflow, retirement section and completion stage in the skill, checklist and checker comment; candidate is the working tree against c1a6317b4be3aa5d531e22895c662eb186051f1d. Retained: eligibility validation, genuine closure metadata, seven complete days, exclusions, read-only report, consolidated reference and recovery safeguards, Herald deletion, standing authorization, local-only coverage and no post-acceptance evidence changes. Translated: closure-time check and delivery placement to task-start check and task delivery; closure stage no longer performs the deletion itself. Retired: repeat check at closure after a completed task check, by the user's explicit direction. No other original obligation is retired.
- L5 — 2026-11-30: user approved the operational diff subject to S1's tracked-task and already-published-PR clarifications; accepted 43 inspected, zero eligible and zero deleted; authorized finalization, commit, push, PR creation and publication verification. No inventory or retirement rerun; no merge, independent review, worktree, new scripts, dependencies or unrelated checks.
- L6 — Cipher manually compared S1 and R29 to the changed workflow, skill and checklist: a new authorized tracked task, including local-only, checks after preparation; small, read-only and unauthorized work does not; a pre-publication resume reuses valid evidence or checks if missing; an already-published PR defers unrelated retirement to the next eligible new tracked task. Expected and observed instructions match. S1 and R29 reverified; S2–S4 and L4's preservation accounting remain unchanged. No executable RED applies to these prose clarifications.
- L7 — Implementation committed as 524c159514bfb6f3d780fcf30ca608d241fca12f. Cipher ran `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` and `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features/organic-driven-development.md`; both reported ok. S1–S4 verified against committed instructions, accepted retirement report and distribution clearance; no independent review requested. Eligibility, recovery and authorization obligations remain in the skill, and the durable requirement is R29.
- L8 — Close: S1–S4 satisfied; no findings open, no retirement deletion required, and closure awaits its authorized commit. Evidence: 524c159514bfb6f3d780fcf30ca608d241fca12f and L2–L7.
