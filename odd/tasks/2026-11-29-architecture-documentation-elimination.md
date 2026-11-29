# Architecture documentation elimination

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-11-29
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-11-29
> **Objective:** Eliminate the ADR artifact type and its lifecycle: delete `docs/architecture/` and the shared architecture-decision workflow, and leave every surviving responsibility with its existing canonical owner.
> **Branch:** refactor/governance/remove-adr-lifecycle
> **Delivery:** Three work units delivered on the feature branch. Unit 1 — source-local elimination: delete the 16 files under `docs/architecture/` and update the source-local references. Unit 2 — governance removal: delete `.aicore/core/knowledge/architecture-decision-workflow.md`, remove its clearance declarations, and update the instruction routing and the repository documentation. Unit 3 — distributed corrections: the approved architecture-procedure sentence, the two testing-guide review clauses, and the configuration comment. Rollback boundary is the whole set; each unit is one coherent revertible outcome.
> **Runner:** `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`; `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`; `pnpm lint`; `pnpm format:check`; `pnpm typecheck`; `pnpm --dir cli/aicore test`; `pnpm --dir cli/aicore test:e2e`; `node .agents/skills/op-skill-creator/scripts/check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json`

Load and read the `odd-workflow` skill (`.agents/skills/odd-workflow/SKILL.md`) before creating or maintaining this record. Its creation, delivery, change and closure procedures are canonical; this template illustrates their layout, not another policy definition.

## Specs

- S1 — The source-local `docs/architecture/` directory and every document in it no longer exist. Acceptance: list `docs/architecture/` and observe that it does not exist, and observe that each of its 16 former paths is absent.
- S2 — The shared architecture-decision workflow file and both of its distribution declarations no longer exist. Acceptance: read `.aicore/core/knowledge/architecture-decision-workflow.md` and observe it is absent; read `distribution-clearance.json` and observe that no entry names it; read `distribution-clearance.definition.md` and observe that no row names it.
- S3 — No active instruction, contract, skill or configuration routes to a removed artifact. Acceptance: search the repository for `docs/architecture`, `architecture-decision-workflow`, `architecture/decisions`, `architecture/history` and `odd-adoption-status` and read every remaining hit; observe that each is inside a closed ODD task record or inside a research record quoting a retired upstream path, and that no hit is a live route to a removed file.
- S4 — Every currently applicable architectural rule stays readable at its canonical owner. Acceptance: read `.aicore/core/architecture/README.md` contract boundaries and architecture decision procedure, `.aicore/core/architecture/implementation/architecture.md` C2, C3, C8, C9 and C10, `.aicore/core/architecture/testing/architecture.md` T10, and the file-organization section of each testing stack guide; observe that each rule the removed records carried is stated at one of those owners.
- S5 — A significant architectural change still requires explicit user authorization. Acceptance: read the architecture decision procedure step 10 in `.aicore/core/architecture/README.md`, the decision-only stops in `AGENTS.md`, and the user-authority-only rule in `.aicore/core/knowledge/agent-rules.md`; observe that an architectural convention change requires a documented deviation and approval, and that a decision reserved to the user is never taken on the coordinator's own judgment.
- S6 — The four current local departures from upstream ODD stay covered by a surviving owner. Acceptance: for each of the four, read the named surviving owner and observe the departure stated there — the high-risk independent-review recommendation in `AGENTS.md` risk and verification, the exclusive Git and GitHub boundary in `AGENTS.md` Git and GitHub execution ownership, the durable feature files, evidence discipline and retention policy in `odd/features/durable-feature-file.md`, `odd/features/organic-driven-development.md` and `.aicore/core/knowledge/agent-rules.md`, and the disabled native receipt-driven development in `.aicore/core/knowledge/agent-workflow.md`.
- S7 — The synchronization consequence of the removed cleared source is the tested preserve-and-report behaviour, and no destination is modified. Acceptance: run `pnpm --dir cli/aicore test` and `pnpm --dir cli/aicore test:e2e` and observe the region-managed-missing-source cases pass; observe that this change wrote no destination root.
- S8 — Each removed approval stays recoverable from Git at a recorded reference. Acceptance: read the Log entry carrying the recovery references and observe one resolvable commit reference per removed approval.
- S9 — No replacement ADR directory, archive, register, or new governance mechanism exists. Acceptance: enumerate the paths this change adds and observe that it adds only this record and no other artifact.
- S10 — Closed ODD task records keep their historical text. Acceptance: read the ADR-citing lines of `odd/tasks/2026-11-22-external-output-contracts.md` and `odd/tasks/2026-11-24-shared-tooling-standards.md` and observe that they are unchanged.

## Tasks

- T1 | S8 | delegated (read-only Git fact request; Git execution belongs to Herald 📯 (Release Manager)) — Herald 📯 (Release Manager) | done | commit: 46e4ff7d27a5d0aa8d9c175b391b36e2960b95bd
- T2 | S1, S3 | inline (source-local elimination; no specialist ownership or gate applies) — Cipher 🔓 (Lead Orchestrator) | done | commit: 46e4ff7d27a5d0aa8d9c175b391b36e2960b95bd
- T3 | S2, S3 | inline (governance removal; clearance registry and instruction routing owners) — Cipher 🔓 (Lead Orchestrator) | done | commit: 2ff8677f8beea3be51776b55609ae0420ba5fc39
- T4 | S4, S5, S6 | inline (distributed contract corrections; the approved minimal edit) — Cipher 🔓 (Lead Orchestrator) | done | commit: bdbdb9f8c5c41369c755d5577652f978869d389f
- T5 | S7, S9, S10 | inline (verification and closure; the project's reviewed checks) — Cipher 🔓 (Lead Orchestrator) | done | commit: 46e4ff7d27a5d0aa8d9c175b391b36e2960b95bd

## Log

- L1 — 2026-11-29 — Authorization and scope, quoted verbatim:

```text
## 1. Decisions

- **D1 — APPROVED:** Delete all 16 files under `docs/architecture/` and eliminate the directory entirely.
- **D2 — APPROVED:** Delete `.aicore/core/knowledge/architecture-decision-workflow.md` and remove its distribution clearance. Accept the resulting destination reconciliation obligation.
- **D3 — APPROVED:** Historical approvals may become recoverable exclusively through Git history. Do not create a replacement approvals register, archive or ADR directory.
- **D4 — APPROVED:** Apply the proposed minimal distributed architecture corrections.
- **D5 — APPROVED:** Apply the necessary reference updates and the correction to `odd/features/instruction-context.md`.

Implementation is authorized. Commit, push, PR publication and merge are not authorized yet.
```

  The intended outcome and the surviving responsibility model, quoted verbatim:

```text
## 2. Intended outcome

Completely eliminate the separate ADR artifact type and its associated lifecycle.

The surviving responsibility model must be:

- `.aicore/core/architecture/`: authoritative architecture contracts.
- Skills and operational knowledge: execution procedures and rules.
- `odd/features/`: durable functional capabilities and requirements.
- `odd/tasks/`: temporary execution records governed by the existing retirement policy.
- Git and PR history: historical decisions, approvals and implementation evidence.
- `docs/research/`: reusable research where independently justified.

Significant architectural changes must continue to require explicit user authorization under the existing rules.

Do not introduce a new mechanism to replace the ADR workflow. Preserve its necessary responsibilities through existing mechanisms only.
```

  The implementation constraints, quoted verbatim:

```text
## 4. Implementation constraints

- No replacement ADR directory.
- No replacement archive.
- No replacement decision register.
- No new skill, validator, workflow or abstraction.
- No redundant policy documentation.
- No unnecessary changes to architecture contracts.
- No historical rewriting of closed ODD tasks.
- No changes to the existing ODD retirement policy.
- No conversion of durable features into execution histories.
- No modifications to external or destination projects.
- Maintain LF line endings.
- Respect Herald's exclusive Git ownership.

The new sentence in the canonical architecture decision procedure must be minimal and must not recreate the eliminated ADR lifecycle under another name.

The correction to `odd/features/instruction-context.md` must describe the surviving capability, not the history of this cleanup.
```

  The required reconciliation of the investigation inconsistencies, quoted verbatim:

```text
## 3. Correct investigation inconsistencies

Before implementation, reconcile the following findings:

### F1 — Inventory count

The inventory contains 11 ADRs, not 12. Reconcile the exact document count.

### F2 — Approval count

Your introduction mentions three historical approvals, while the detailed report identifies five: ADR 0003, 0004, 0005, 0007 and 0008.

Reconcile this discrepancy and establish their Git recoverability through Herald before deletion.

Record the exact recovery references in the temporary governing ODD task. Do not create a permanent replacement artifact or change its retirement policy.

### F3 — Token consumption

A reference to `odd-adoption-status.md` does not prove that the entire file is loaded every turn.

Distinguish:

- Automatically loaded content.
- Mandatory reads.
- Conditional reads.
- Referenced but not necessarily loaded content.
- Estimated token counts.
- Measured runtime consumption.

Do not claim runtime savings without runtime evidence.

### F4 — Implementation scope

Reconcile the 12-file reference-update claim, the listed paths and their source-local or distributed ownership.

Provide one authoritative changed-path inventory.

Remove the obsolete illustrative `docs/architecture/` reference in `.opencode/opencode.jsonc` if it has no continuing purpose. There is no reason to retain an obsolete example in an active configuration file.

### F5 — ADR 0012 status

Deleting ADR 0012 does not constitute retroactive acceptance of that ADR.

Preserve the currently implemented tooling standards under their existing canonical owners. Do not reopen, extend or reinterpret those standards as part of this task.

### F6 — Destination reconciliation

Verify the expected synchronization consequences using the existing read-only verification mechanisms.

Do not modify, synchronize, reconcile or migrate destination projects.

Report the expected reconciliation requirement separately from unexpected errors.
```

  The required verification, quoted verbatim:

```text
## 5. Verification

Establish the baseline before making changes so that pre-existing failures are distinguishable from regressions.

Execute the proposed verification suite and additionally confirm:

1. `docs/architecture/` no longer exists.
2. The separate ADR workflow no longer exists.
3. Its distribution clearance is removed.
4. No active instructions, contracts, skills or configuration reference the deleted artifacts.
5. Historical references in closed records remain untouched.
6. All currently applicable architectural requirements remain accessible through their canonical owners.
7. Explicit user authorization remains mandatory where previously required.
8. All four current ODD deviations identified in the investigation remain covered.
9. No unexpected synchronization regression has been introduced.
10. No replacement documentation or governance mechanism has been created.

Do not fix unrelated baseline failures without authorization.
```

  Authority: the user's explicit authorization of D1–D5 and of this implementation. Commit, push, pull-request publication and merge are not authorized.
- L2 — 2026-11-29 — Reconciliation of the investigation inconsistencies. **F1:** the directory holds 16 files — 2 at its root (`README.md`, `odd-adoption-status.md`), 12 under `decisions/` (1 template and 11 ADRs: 0001, 0002, 0003, 0004, 0005, 0007, 0008, 0009, 0010, 0011, 0012; ADR 0006 was removed on 2026-11-01) and 2 under `history/`. The ADR count is 11, not 12; the earlier report's prose wording was wrong and the file list was right. **F2:** five approvals are affected, not three — ADR 0003, 0004, 0005, 0007 and 0008 — because the ADR 0009, 0010 and 0011 approvals each survive in a live task record. The count is reconciled; the Git recoverability is established at L4 before any deletion. **F3:** the token claim is withdrawn as stated and replaced by the categorized account in the final report — the always-loaded instruction set is `.opencode/opencode.jsonc` `instructions` plus the root runtime spec, and it contains no deleted byte; the `odd-adoption-status.md` path was a reference, not a load; the removed file's size is a static byte count and any token figure derived from it is an estimate; no runtime measurement was taken and none is claimed. **F4:** the authoritative changed-path inventory is the one carried by this record's task set — 15 files modified, 1 record added, 17 files deleted — superseding the earlier "12-file" claim, which counted neither the distributed architecture README nor the configuration comment, and correcting this entry's own first count of 16 modified files. **F5:** the tooling standards are untouched; ADR 0012's removal is a deletion of an unapproved proposal and is not an acceptance of it. **F6:** the expected destination consequence is verified against the engine's own contract and test suite rather than by running a synchronization; no destination is touched.
- L3 — 2026-11-29 — Baseline established before any write, so pre-existing failures are distinguishable from regressions. `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` reported 49 records `ok` (exit 0); `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features` reported 20 files `ok` (exit 0), with `instruction-context.md` at derived status `achieved` and `architecture-contract.md` at `partial`; `pnpm lint` reported `$ oxlint` with no finding (exit 0); `pnpm format:check` reported `Checked 460 files in 60ms. No fixes applied.` (exit 0); `pnpm typecheck` completed every workspace project and the non-workspace root (exit 0); `pnpm --dir cli/aicore test` reported 28 files and 224 passed with 1 skipped (exit 0); `pnpm --dir cli/aicore test:e2e` reported 17 files and 27 passed (exit 0). No baseline failure exists.
- L4 — 2026-11-29 — Git recoverability of the five affected decisions, established through Herald 📯 (Release Manager) before any deletion, as F2 requires. All five decision files are tracked, present in the `main` tip tree at `c66e3c98a729e3e79c04b2b66e76700893ea6ac4`, and byte-identical between their recovery commit, the `main` tip and the working tree; none is untracked, so deleting them destroys no content that is not recoverable. `main` equals `origin/main`, so every reference below is in pushed history. Each reference is used as `git show <sha>:<path>`:

  - ADR 0003 — decision file `026170c9fd9267e0414c5adf60d52188e2cd04fd`; governing record `046a04e47092f5e65ad763ee9d06eac089b744be` (`odd/tasks/architecture-documentation.md`), T6 row and L12. Its status was set by a coordinator acceptance of the combined independent-review gate, not by a user approval.
  - ADR 0004 — decision file `c85fbc79d2450154403bd229dd6b907c0f1251c9`; governing record `7d7f22eb243f9492e55ba721af1d6cc19decc995` (`odd/tasks/adr-propagation-and-architecture-conformance.md`), L23, user decision, verbatim `accept`.
  - ADR 0005 — decision file `ae4247988a9c3f82a11257bd57a8f55bb34e6c78`; governing record `7d7f22eb243f9492e55ba721af1d6cc19decc995` (same record), L13, user decision, verbatim `accept it`.
  - ADR 0007 — decision file `c85fbc79d2450154403bd229dd6b907c0f1251c9`; governing record `af31fb292c0baf8949f404d817a93fdfebe74545` (`odd/tasks/2026-11-05-domain-architecture-definitions.md`), L30, explicit user acceptance, verbatim `accept`.
  - ADR 0008 — decision file `c85fbc79d2450154403bd229dd6b907c0f1251c9`; governing record `c85fbc79d2450154403bd229dd6b907c0f1251c9` (`odd/tasks/2026-11-12-pnpm-synchronization-cli.md`), L17 carries the approved clarification and L18 records its propagation into the decision record.

  Two corrections to the investigation's framing, taken from the same evidence and carried into the final report. ADR 0004's user approval is carried by its `**Amended:** 2026-10-30` line; its `**Accepted:** 2026-10-29 — research finding, not a user preference` line is the superseded historical basis. ADR 0003's status was set by a coordinator acceptance, so it is listed with its nature stated rather than as a user approval. A retrieval caveat for anyone repeating this: `git log -1 main -- <retired record path>` returns the removal commit and `git show <removal commit>:<path>` fails, so the references above are the last commits whose trees contain the records. ADR 0007's decision file names itself the authoritative home of its own approval, so deleting it removes that home and the governing record L30 is the recovery.
- L5 — 2026-11-29 — Instruction-change obligation accounting, with original and candidate inputs identified. Original inputs: `.aicore/core/knowledge/architecture-decision-workflow.md` in full, its 72 lines of core region and project region; the 16 files under `docs/architecture/`; the instruction routing in `AGENTS.md`; the local-departures, keep-files-small and durable-history paragraphs in `.aicore/core/knowledge/agent-workflow.md`; the repository map and the source-local documentation map; the clearance registry and its format definition; R5 of `odd/features/instruction-context.md`; the architecture decision procedure in `.aicore/core/architecture/README.md`; the review metadata of the two testing stack guides; the branch-family comment in `.opencode/opencode.jsonc`; and the four research records that cited a removed path. Candidate inputs: the same surfaces after the change, plus this record.

  Retained unchanged: the user-authority rule and the decision-only stops that make an explicit user approval mandatory; the architecture owner's own authority over its text; the optional and never-required status of an independent review; the content model's "New rules", "One edit home" and "Cite, do not copy" duties; the evidence discipline's bar on asserting a rule from a record's own claim; the durable feature file's tick-derived status; the research record's role as the evidence owner; the record-retirement policy and every closed record's historical text; and the implemented tooling standards with their canonical owners, which this change neither reopens nor reinterprets.

  Translated: the decision lifecycle's propagate-and-verify duty moved to the architecture content model and to the owner-text verification the runtime already requires; the acceptance gate's three conditions moved to the same owners; the authoring agent's propagation verification moved to the author's own verification against the owner text; the discoverability rule moved to the architecture decision procedure's instruction to document a proposed deviation in the project's own documentation and request approval; the lifecycle's research-first step moved to the saved-research binding and to the workflow's exploration and uncertainty steps; the lifecycle's propose step moved to the task record's specifications and the durable feature file's requirements.

  Retired with authority: the decision-record artifact type and its template, its four statuses, the acceptance ceremony it described, its ownership list, and its project-region pointer to the source-local location. Each is retired because the artifact it governed no longer exists, and the responsibilities those clauses carried are retained or translated above rather than dropped. No obligation of the 11 decision records is newly retired by this change: each record's operative rules were already carried by the owner its own propagation section names, verified before the deletion.

  Authorization and rationale: the user approved D1–D5, including the explicit acceptance that historical approvals become recoverable exclusively through Git history and the explicit refusal of a replacement approvals register, archive or ADR directory. The destination consequence is accepted by the same authorization.
- L6 — 2026-11-29 — Verification against this record's own requirements, after the change. `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` reported 50 records `ok` (exit 0) — the 49 pre-existing records plus this one; `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features` reported 20 files `ok` (exit 0) with every derived status unchanged from the baseline, `instruction-context.md` still `achieved` after its R5 correction; `pnpm lint` reported `$ oxlint` with no finding (exit 0); `pnpm format:check` reported `Checked 443 files in 49ms. No fixes applied.` (exit 0); `pnpm typecheck` completed every workspace project and the non-workspace root (exit 0); `pnpm --dir cli/aicore test` reported 28 files and 224 passed with 1 skipped (exit 0); `pnpm --dir cli/aicore test:e2e` reported 17 files and 27 passed (exit 0); the Unicode text check reported no finding over all sixteen changed and added files (exit 0). `docs/architecture` and the shared decision-workflow file are absent, and no changed file contains a CRLF terminator.

  The four formatting differences the first post-change `format:check` reported were table-column realignment caused by the removed and shortened cells in four files this change edited; the autofix counterpart corrected exactly those four paths and the check then exited 0. No baseline failure was introduced, and no unrelated baseline failure existed to fix.

  The reference audit searched the repository for `docs/architecture`, `architecture-decision-workflow`, `architecture/decisions`, `architecture/history` and `odd-adoption-status`. Every remaining hit is inside a closed ODD task record's historical text, inside a research record quoting a retired upstream path from the Gentleman-Programming repository, or inside this record. No active instruction, contract, skill or configuration routes to a removed artifact, and the closed records' ADR-citing lines are byte-unchanged.

  The composed full run `pnpm verify:full` then passed at the delivered state: formatting, linting and type checking across every workspace project, the skill package suites at 177 passed in `odd-workflow`, 88 in `git-pr-workflow`, 128 in `incident-workflow`, 53 in `op-skill-creator`, 50 in `git-pr` and 22 in `op-model`, the System One suite at 40 passed, the synchronization CLI at 224 passed with 1 skipped, and its end-to-end suite at 27 passed.

  A link audit over the eleven changed documents that carry relative links found nine unresolved targets, all of them pointing at retired ODD task records — `odd/tasks/gentle-ai-odd-blueprint-research.md` and `odd/tasks/project-structure-and-research.md`. They are pre-existing and outside this change's scope: `odd/tasks/2026-11-15-project-owned-artifacts.md` L333 already records `docs/research/` links to retired records as known limitations rather than migration defects. None of them names a path this change deleted, and none was repaired, because the authorization withholds fixing unrelated baseline failures. Every link that pointed at a removed artifact now resolves.
- L7 — 2026-11-29 — Expected destination consequence, established from the engine's own contract rather than by running a synchronization. The removed source was a `region`-mode cleared file and is now absent from the clearance registry, so a destination bound to it takes the unestablished-ownership path in `cli/aicore/src/domain/synchronization/bindings.ts`: the destination file is preserved, the destination joins `pending`, and the root file carries the reconciliation blocker naming the source with the reason that its ownership cannot be established. The engine's own tests cover this contract — `tests/unit/apply-core-revision.use-case.spec.ts` retires a raw source that no longer exists while preserving a region source with no clearance record, and `tests/integration/sync-lifecycle-workflow.test.ts` asserts that a region-managed source that no longer exists keeps its destination file and its destination-owned region and is reported as blocked — and both pass in the suite run above. No destination project was synchronized, reconciled or migrated, and no destination file was written. This is the expected reconciliation requirement, not an unexpected error.
- L8 — 2026-11-29 — Task state at the point the commit was still unauthorized. The authorized work was delivered in the working tree and verified at L6; it was not committed, because the authorization withheld commit, push, pull-request publication and merge. Every task row therefore sat at `in progress` with `commit: pending` and the record stayed active: a `done` row requires the commit that carries its work, and no such commit existed yet. The delivery stopped at the user's commit authorization, which was subsequently given; see L9 and L10.
- L9 — 2026-11-29 — Retirement check run in the closure work unit, before the closure commit and before any pull request is published: `node .agents/skills/odd-workflow/scripts/retirement_check.ts odd/tasks --as-of 2026-11-29` reported `10 candidates of 50 records`. All ten carry an established retention disposition and none is deleted. Seven are retained under the per-record durable-evidence reasons recorded at `odd/tasks/2026-11-27-odd-workflow-efficiency.md` L10 and confirmed at `odd/tasks/2026-11-27-herald-instruction-efficiency.md` L13 and `odd/tasks/2026-11-28-publication-stage-boundary.md` L13, under the user's instruction to preserve previously established retirement dispositions. Three more — `2026-11-21-architecture-selection-policy.md`, `2026-11-22-external-output-contracts.md` and `2026-11-22-technical-collaboration-contract.md` — reached the age threshold and are retained under `odd/tasks/2026-11-28-mcp-retrieval-efficiency.md` L15, which records that their durable-evidence dependency safeguard was not established. This change establishes no durable-evidence surface for any of them, so no retirement disposition is changed and no record is deleted.

  Record-count reconciliation. The investigation's inventory cited 57 task records; the first post-change validator run was reported as 54; the verified counts are 49 before this change and 50 after, the difference being this record. The 57 was an inventory miscount and the 54 a miscount of the validator's own output; both are corrected here. No task record was removed: all 49 pre-existing records are present and each validates `ok`. The same class of miscount affected two neighbouring figures in that inventory — `odd/features/` holds 19 files, not 20, and `docs/research/` holds 20 Markdown files, not 24 — while the architecture contract's 15 files and 247,014 bytes were accurate, and the 434 KB figure named `.aicore/core` as a whole rather than the architecture directory.

  Approval reconciliation. Four of the five affected decisions rest on a **user** approval and one on a **coordinator** acceptance. ADR 0004 rests on the user's verbatim `accept` at L23 of the retired `adr-propagation-and-architecture-conformance` record, carried by the decision record's `**Amended:** 2026-10-30` line rather than by its superseded research-only `**Accepted:** 2026-10-29` line. ADR 0005 rests on the user's verbatim `accept it` at L13 of the same record. ADR 0007 rests on the user's explicit verbatim `accept` at L30 of the retired `2026-11-05-domain-architecture-definitions` record. ADR 0008 rests on the approved T10 clarification recorded at L17 of the retired `2026-11-12-pnpm-synchronization-cli` record. ADR 0003 rests on no user approval: its status was set by a coordinator acceptance of the combined independent-review gate, recorded at the T6 row and L12 of the retired `architecture-documentation` record. All five remain recoverable in Git at the references recorded at L4.
- L10 — Close: 2026-11-29 — The ADR artifact type and its separate governance lifecycle are eliminated. The source-local `docs/architecture/` set and the shared decision-workflow file are deleted, the clearance declarations and the instruction routing are updated, and every surviving responsibility stays with its existing canonical owner. The canonical architecture contracts are unchanged in substance, the architecture decision procedure still requires a proposed deviation to be documented and approved before an architectural convention changes, and the user-authority rule and the decision-only stops are untouched, so explicit user authorization for a significant architectural change remains mandatory. The four user approvals and the one coordinator acceptance remain recoverable in Git at the references recorded at L4. The changed-path inventory is 17 deletions, 15 modifications and 1 addition across 33 paths, matching the committed candidate exactly. Verification is the automated evidence at L6 and L7 plus self-review; no independent review ran and none is claimed, and no finding remains open. The delivery is complete; pull-request publication is a separate stage and the merge remains the user's decision alone.
- L11 — 2026-11-29 — Post-closure factual correction, made before publication. The `Branch` and `Delivery` header fields were written while no branch was authorized and still stated that fact; the branch `refactor/governance/remove-adr-lifecycle` now exists and carries the delivery, so both fields are corrected to the actual value. The status, the disposition, the closed date, the task rows, the closure evidence and L1–L10 are unchanged, and the correction neither reopens nor alters the closure. It is recorded here rather than left as a silent edit.
