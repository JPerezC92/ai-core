# Exclusive Core ownership

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-04
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-04
> **Objective:** Replace shared-ownership distribution with exclusively owned files: a project-owned instruction file, a Core-owned contract and policies, a content-agnostic CLI with an ownership preflight, and a review skill for instruction conflicts.
> **Branch:** `refactor/core/exclusive-ownership`
> **Delivery:** Work-unit commits on the current checkout, one per unit: contract move, review skill, debt and escalation policy split, feature rewrite, CLI engine, adoption documentation. No pull request yet.
> **Runner:** pnpm verify

## Specs

- S1 — Every distributed file is exclusively Core-owned and every project-owned file is exclusively project-owned, with no managed region and no content merge; the OpenCode configuration is the single documented exception and keeps its current synchronization. Acceptance: inspect the clearance registry and verify every row is `raw` except the OpenCode configuration row, which keeps its declared mode.
- S2 — `AGENTS.md` is project-owned and the shared operating contract is a Core-owned file injected through `instructions`, declared once in the Core configuration; project instructions may add obligations and may not weaken or contradict it. Acceptance: open `AGENTS.md` and verify it carries no Core region, then open the Core configuration and verify the contract is declared in `instructions`.
- S3 — A Core skill reviews a project's instruction set against the Core contract and reports every restated, weakened or contradicted obligation, plus every declared instruction file that is missing, without editing or blocking. Acceptance: invoke `instruction-conflict-review` on a project whose `AGENTS.md` restates a Core rule and verify one finding that quotes both statements.
- S4 — Core owns the debt and escalation policy; the project owns its register at a path its own instructions declare, and an undeclared or missing register is reported, never invented. Acceptance: read the policy and verify it names no fixed register path, then verify a project without a declaration yields a report instead of a new file.
- S5 — Synchronization creates new desired paths, updates or recreates managed ones, deletes managed paths absent from the desired distribution, and leaves any other path untouched; a retired path already absent on disk is not recreated. Acceptance: synchronize a destination holding a retired path that is absent from disk and verify no file is recreated.
- S6 — Every desired path that already exists and is not managed is an ownership collision, all detectable collisions are collected before the first distribution operation, and a collision leaves every file and the inventory unchanged. Acceptance: place two unmanaged files at desired paths and verify one blocked outcome naming both, with no file created, updated or deleted.
- S7 — A planned deletion is shown to the user and confirmed; declining leaves every file and the inventory unchanged, and a non-interactive run deletes nothing and reports the paths. Acceptance: run synchronization with one retired path and decline the confirmation, then verify the file and the inventory are unchanged.
- S8 — A collision-blocked run writes one destination-local report whose path the output names, and that report requires no reconciliation phase, no agent and no version-control investigation. Acceptance: block a run by collision and verify the output names the report path and the report lists every collision with its path and reason.
- S9 — The managed inventory records ownership only: no new state file, no schema gate and no journal; a retired entry is dropped by the run that completes its deletion. Acceptance: decline a deletion and verify the inventory is unchanged, then accept it and verify the entry is gone.
- S10 — `check` reports presence, inventory consistency and the pinned revision without writing. Acceptance: run `check` on a destination missing one managed file and verify it reports that path and changes no file.

## Tasks

- T1 | S2 | inline (sequenced edits across shared owners; no independent surface) — Cipher 🔓 (Lead Orchestrator) | done | commit: abba90cd87680cca82544e68b10b7908e7e3d006
- T2 | S3 | inline (single self-contained skill; no bounded exploration needed) — Cipher 🔓 (Lead Orchestrator) | done | commit: abba90cd87680cca82544e68b10b7908e7e3d006
- T3 | S4 | inline (policy/register split across two owners) — Cipher 🔓 (Lead Orchestrator) | done | commit: abba90cd87680cca82544e68b10b7908e7e3d006
- T4 | S1 | inline (remaining ownership rows and the documented configuration exception) — Cipher 🔓 (Lead Orchestrator) | done | commit: abba90cd87680cca82544e68b10b7908e7e3d006
- T5 | S5 | inline (distribution lifecycle and inventory behaviour) — Cipher 🔓 (Lead Orchestrator) | done | commit: 20135e45cd007e23d513acb3a7c1b3986ac86582
- T6 | S6 | inline (collision preflight and report) — Cipher 🔓 (Lead Orchestrator) | done | commit: 20135e45cd007e23d513acb3a7c1b3986ac86582
- T7 | S7 | inline (deletion confirmation) — Cipher 🔓 (Lead Orchestrator) | done | commit: 20135e45cd007e23d513acb3a7c1b3986ac86582
- T8 | S8 | inline (report content and discoverability) — Cipher 🔓 (Lead Orchestrator) | done | commit: 20135e45cd007e23d513acb3a7c1b3986ac86582
- T9 | S9 | inline (inventory ownership semantics) — Cipher 🔓 (Lead Orchestrator) | done | commit: 20135e45cd007e23d513acb3a7c1b3986ac86582
- T10 | S10 | inline (trimmed check) — Cipher 🔓 (Lead Orchestrator) | done | commit: 5d5eff319eb3b8273bfe4fda650c9edf27c7dcf8
- T11 | S1 | inline (feature contract rewrite) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4dffe80
- T12 | S1 | inline (adoption documentation) — Cipher 🔓 (Lead Orchestrator) | done | commit: e7f009c653a4db1cd340d2ceccb95c9aefdf9746

## Log

- L1 — 2026-12-04 — Record created after the design was closed in conversation. It was missing while the first two units were already written; both are recorded here as in progress, not as delivered. Pointer: this record.
- L2 — 2026-12-04 — Contract unit written: `.aicore/core/knowledge/agent-contract.md` created from the former `AGENTS.md` core region, `AGENTS.md` reduced to project content, the Core configuration's `instructions` array updated, and the clearance row swapped from `AGENTS.md` to the contract. Verdict: not yet committed and not yet reviewed. Pointer: the four paths.
- L3 — 2026-12-04 — Review skill written: `.agents/skills/instruction-conflict-review/SKILL.md` plus its raw clearance row. Verdict: loaded by the runtime; content not yet reviewed. Pointer: the skill path.
- L4 — 2026-12-04 — Debt and escalation unit written: `debt-policy.md` and `escalation-policy.md` created, the project register moved to `docs/debt.md` with its allocation counter, `AGENTS.md` gained a `### Project records` declaration, the two region rows were replaced in the clearance registry, and the old `.aicore/core/knowledge/debt.md` and `escalation.md` were deleted. Active consumers updated: `agent-workflow.md`, `herald.md`, the `incident-workflow` SKILL and two references, and the clearance definition's path cells. Verdict: reference sweep clean on those surfaces; uncommitted. Deferred pointers, each to its owning task: `README.md` map, adoption and clone text (T12); `odd/features/accepted-debt-register.md` (T11); the CLI blocker body and the definition document's region prose (T5, T12). Pointer: those paths.
- L5 — 2026-12-04 — `agent-rules.md` converted to `raw` and stripped of both marker pairs; its project region held only the System 1 reply footer, which moved to the project-owned `docs/system-one.md` and is referenced from `AGENTS.md` → `### System 1 execution contract`. Verdict: clearance parses with 28 entries and both shared instruction files are `raw`; no dangling footer reference remains. Consequence recorded: the next synchronization overwrites each destination's `agent-rules.md` whole, so any project-region content a destination had added there is replaced without detection. Pointer: `agent-rules.md`, `docs/system-one.md`, `AGENTS.md`.
- L6 — 2026-12-04 — Remaining shared-ownership rows retired: the `diagnostics/` and `.opencode/agents/` clearance roots changed to `raw`, the three region-bound skills (`odd-workflow`, `git-pr-workflow`, `incident-workflow`) converted to markerless raw with `region_files` removed and versions bumped, and `git-pr` markers stripped. Project data moved out of Core files: `docs/diagnostics-history.md` for the diagnostic historical-context paragraph, `AGENTS.md` gained `### Git base binding` and `### Incident workflow bindings`, and `herald.md` now reads its base binding from the project's instructions. Verdict: registry is 27 `raw` plus 1 `merge`, zero `region_files`, and no region marker remains in any distributed file. Consequence recorded: a destination that added content to those regions loses it at its next synchronization — Tismart holds three historical rows inside `problems.md`'s region and pointer lines inside `symptoms.md`'s. Pointer: those paths.
- L7 — 2026-12-04 — Commit `abba90cd87680cca82544e68b10b7908e7e3d006` on `refactor/core/exclusive-ownership` carries T1–T4 (25 files, one rename pair). T5 begun: the pure lifecycle table `cli/aicore/src/domain/synchronization/lifecycle.ts` and its spec `tests/unit/lifecycle.spec.ts` added; `pnpm --dir cli/aicore exec vitest run tests/unit/lifecycle.spec.ts` → 9 passed, exit 0. The module is not yet wired: `plan-update-changes` and `plan-enrollment-changes` still carry the old modes. Pointer: those paths.
- L8 — 2026-12-04 — Commit `20135e45cd007e23d513acb3a7c1b3986ac86582` carries T5–T9 (45 files: 18 modified, 13 obsolete e2e specs deleted, 14 added). The engine now decides every path by the lifecycle table, blocks on a collected collision set with the destination-local report, confirms planned deletions, records the desired set as the inventory, and no longer reads distributed content. `pnpm verify:full` → all gates green: format, lint, typecheck, 307 unit, 99 integration, 12 e2e, every skill suite and the MCP suite. Pointer: the commit and this Log.
- L9 — 2026-12-04 — Commits `5d5eff3` (trimmed verification), `bbfbca8` (unsafe-target guard restored in the distribution engine) and `4dffe80` (feature contracts) land the remaining engine and record work. T12 written: `README.md` adoption, ownership, retirement, migration and root-layout sections rewritten to the exclusive-ownership model; `.opencode/skills/core-sync/SKILL.md` rewritten as the operator contract at `3.0.0`; `distribution-clearance.definition.md` rewritten to the current record kinds; `op-skill-creator` and `op-agent-creator` corrected to the markerless raw-bound contract; `AGENTS.md` operator boundary updated. `pnpm verify:full` green again (291 unit, 99 integration, 12 e2e, skills and MCP). Pointer: those paths.
- L10 — Close: 2026-12-04 — all ten Specs delivered: exclusive ownership with the documented configuration exception, the project-owned `AGENTS.md` plus the injected contract, the review skill, the debt and escalation policy split, the lifecycle table, the complete collision preflight, the confirmed retirement, the destination-local report, the ownership inventory and the presence-only verification. Commits: `abba90c`, `20135e4`, `5d5eff3`, `bbfbca8`, `4dffe80`, `e7f009c`. Verification: `pnpm verify:full` green on `e7f009c` (format, lint, typecheck, 291 unit, 99 integration, 12 e2e, every skill suite, the MCP suite). Deliberately outside this task's Specs and left open in the feature: R32 (report-write failure still names the collisions) and R33 (legacy shared-ownership state is not auto-converted); the feature therefore stays `partial` and neither is claimed as delivered. No independent review was requested; verification is automated checks plus self-review. Pointer: this record and the tree at `e7f009c`.

### Log evidence

Material directives preserved verbatim:

````
En este momento no creo que debamos tocar algo sobre la sincronización de el config de OpenCode
````

````
la eliminación se notifica y el usuario elige si o no
````

````
Si hay una regla que esté en un archivo distribuido del core y existe la misma regla de alguna manera, ya sea en cualquier forma de modificación, el agente debe reportarlo. Y debe prevalecer siempre lo que se distribuye del core
````
