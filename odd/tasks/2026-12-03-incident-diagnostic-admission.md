# Incident diagnostic admission and reuse

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-03
> **Closed:** 2026-12-03
> **Disposition:** completed
> **Objective:** Align diagnostic admission, recurrence recording, the reusable-pack contract, duplicate prevention and durable-record wording with a verified observable failure signature that carries sufficient evidence while the root cause remains undetermined.
> **Branch:** `fix/incident-workflow/align-diagnostic-admission`
> **Delivery:** One documentation work unit spanning the shared diagnostic contract, the incident-workflow instructions and the durable ticket-record template, delivered as one local work-unit commit on a dedicated branch; the record's closure edit rides a follow-up commit on the same branch. No push, pull request or merge in this delivery.
> **Runner:** `pnpm --dir .agents/skills/incident-workflow exec vitest run`; `pnpm --dir cli/aicore test`; `pnpm --dir cli/aicore test:e2e`; `pnpm verify`; `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`; `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`; `pnpm aicore check`

Load and read the `odd-workflow` skill (`.agents/skills/odd-workflow/SKILL.md`) before creating or maintaining this record. Its creation, delivery, change and closure procedures are canonical; this template illustrates their layout, not another policy definition.

## Specs

- S1 — Diagnostic admission accepts a verified observable failure signature supported by sufficient evidence even when the root cause is undetermined. Acceptance: walk a verified-signature incident whose cause is undetermined through the admission step and observe a symptom class and a `candidate` row admitted without a confirmed cause.
- S2 — An undetermined root cause is represented explicitly with its applicable scope limitation and never as an unevidenced cause. Acceptance: read the `Root cause` field contract and observe that it admits `undetermined` with its scope limitation and excludes an unevidenced cause.
- S3 — A verified recurrence is recorded against an appropriate existing record without root-cause confirmation, and recording it establishes no root-cause equivalence, no lifecycle promotion, no exact identification and no fix authorization. Acceptance: walk a second incident whose signature matches an existing row but whose cause is undetermined and observe its case pointer appended with the row's lifecycle and `Allow_exact` unchanged.
- S4 — Register mutation stays an authorized, approved action and is not performed during investigation. Acceptance: read the investigate step and observe it records no register mutation, and read the admission step and observe it requires the exact approval phrase before mutating.
- S5 — A semantically equivalent existing record is reused or updated instead of a new record being proposed, while distinct problems sharing a symptom are not merged. Acceptance: walk a second incident whose failure signature matches an existing row filed under a differently spelled module and observe the existing row reused rather than a second row filed.
- S6 — The registers are rechecked immediately before an approved mutation, and a materially changed proposal requires a fresh approval rather than a reused one. Acceptance: read the admission step and observe the recheck and the fresh-approval requirement stated.
- S7 — A reusable pack preserves the operations that contributed to the published evidence and those necessary to reproduce it, distinguishes executed, parameterized, reconstructed and unverified operations, and excludes unrelated, failed, exploratory, redundant and unnecessary operations. Acceptance: read the canonical pack content contract and observe each obligation stated once.
- S8 — The pack content contract has one authoritative location and other documents reference it. Acceptance: search the shared diagnostic contract and the incident-workflow instructions for the pack contract and observe one definition and references elsewhere.
- S9 — A legitimate update to the same problem preserves its diagnostic identifier, without changing promotion criteria or automatically changing `Allow_exact`. Acceptance: read the admission rule and observe the identifier preserved, the promotion criterion unchanged and `Allow_exact` still set deliberately.
- S10 — The durable incident record can represent an undetermined root cause and escalation for continued investigation without implying a confirmed code or configuration defect or a required corrective action. Acceptance: read the ticket-record template and the synthesis instructions and observe the undetermined and escalation representation allowed.

## Tasks

- T1 | S1, S2, S4, S9 | inline (shared instruction and contract correction owned by this repository; no delegation trigger) — Cipher 🔓 (Lead Orchestrator) | done | commit: 00591791046f650335493e74aeb16b82462d37ac
- T2 | S3, S5, S6 | inline (shared instruction correction owned by this repository; no delegation trigger) — Cipher 🔓 (Lead Orchestrator) | done | commit: 00591791046f650335493e74aeb16b82462d37ac
- T3 | S7, S8 | inline (single-owner contract consolidation; no delegation trigger) — Cipher 🔓 (Lead Orchestrator) | done | commit: 00591791046f650335493e74aeb16b82462d37ac
- T4 | S10 | inline (durable-record template and synthesis wording; no delegation trigger) — Cipher 🔓 (Lead Orchestrator) | done | commit: 00591791046f650335493e74aeb16b82462d37ac

## Log

- L1 — 2026-12-03 — The user authorized a reduced correction scope after reviewing the diagnostic-knowledge assessment, and stated the implementation clarifications and the strict exclusions verbatim:

```text
Implementation clarifications

- A verified observable failure signature supported by sufficient evidence may justify candidate admission without root cause confirmation.
- Recording a verified recurrence must not automatically establish root cause equivalence, promote a candidate, enable exact identification, or authorize a fix.
- Preserve the distinction between evidence-based identification during investigation and authorized diagnostic register mutation. Do not move register mutation into the investigation phase.
- Semantic duplicate prevention must not merge distinct problems merely because they share a symptom or similar observable behavior.
- Recheck identifiers and semantic equivalence immediately before applying an approved register mutation. If the proposed mutation has materially changed, obtain the applicable approval rather than reusing stale authorization.
- Query pack parameterization must preserve the original operation and processing logic. Reconstructed or unverified operations must never be represented as previously executed or validated.
- Keep the query pack content contract centralized in `diagnostic-guidance.md`. Other documents should reference it rather than duplicate its requirements.

Strictly excluded from this delivery

- C4: mechanical Evidence pointer validation.
- C5: changes to `symptom_ids` persistence or validation.
- C8: deletion or modification of `Problem.activate()`.
- New validators, validation codes, scripts, or runtime behavior.
- Changes to lifecycle promotion semantics.
- New diagnostic structures or discovery mechanisms.
- Unrelated cleanup, refactoring, or technical debt remediation.
- Changes outside the directly affected documentation and workflow instructions.
```

The user also decided: an undetermined root cause is written as `undetermined` with the applicable scope limitation; the pack content contract lives in `diagnostic-guidance.md`; admission requires a verified observable failure signature supported by sufficient evidence; pack association requires an applicable reusable evidence reproduction procedure; no mechanical pointer validator is authorized; `Problem.activate()` is left unchanged; required ODD records are authorized with the eventual implementation; and durable feature documentation must describe current functional requirements rather than implementation history or temporary execution plans. The user withheld commit, push, pull request and merge.

- L2 — 2026-12-03 — Classification is non-small: the work spans a shared core contract, a distributed skill package and a durable record template, and is not resumable from the request plus a diff. The governing task record is the sole bootstrap write; no other mutation precedes it. The durable capability owner already exists as `odd/features/incident-handling.md`, so no new durable file is created. The clean-architecture route yields no applicable section: the change alters workflow and contract prose only, with no layer, operation, folder, port, dependency, persistence or serialization responsibility, so the C11 conditional obligations do not engage.
- L3 — 2026-12-03 — The correction is documentation-only. No TypeScript source, validator, script, validation code, lifecycle promotion criterion, exact-identification semantic, approval mechanism, diagnostic artifact type, index, locking mechanism or destination-owned file is in scope, and the shared content stays project-agnostic: storage paths, layouts, execution technologies and project-specific conventions remain destination-owned.
- L4 — 2026-12-03 — The approved corrections are implemented as local working-tree changes; no commit, push, pull request or merge was made. Changed paths: `.aicore/core/knowledge/diagnostics/problems.md`, `.aicore/core/knowledge/diagnostics/diagnostic-guidance.md`, `.agents/skills/incident-workflow/SKILL.md`, `.agents/skills/incident-workflow/references/_consistency-checklist.md`, `.agents/skills/incident-workflow/references/analysis/02-investigate.md`, `.agents/skills/incident-workflow/references/analysis/03-synthesize.md`, `.agents/skills/incident-workflow/references/ticket-template.md`, `odd/features/incident-handling.md`, and this record. The detail is in the changed files themselves.

  Obligation accounting, original to candidate, with authority and rationale:
  - Retained unchanged: register admission requires the exact approval phrase and a destination-permitted capability before destructive collapse; `candidate` is a first confirmed case eligible for `structural` only; promotion requires a second independent confirmed case; `Allow_exact` remains the per-record gate for an `exact` verdict; `exact` still requires one `active` row with `Allow_exact: yes` and every discriminator evidenced; register rows carry pointers only, never SQL or result tables; an empty register yields `no_match` and a missing register is a defect; escalation is not remediation; the mechanical and semantic split is unchanged.
  - Translated, with the authority recorded in L1: the admission trigger "when the root cause is confirmed" becomes "when a verified observable failure signature is supported by sufficient evidence" at the six gate sites, because the lifecycle model in the same owner defines admission by a confirmed case and the old trigger contradicted it; the durable `case:` pointer is retained and separated from the root-cause condition as occurrence recording; the pack definition "a multi-statement or multi-result correlation" becomes a canonical content contract owned by `diagnostic-guidance.md` and referenced rather than restated; duplicate prevention gains a stated semantic-equivalence criterion, a distinction from distinct problems sharing a symptom, and a recheck immediately before an approved mutation.
  - Retired: none. No original obligation was dropped, and no lifecycle, field, artifact, approval or identification semantic was changed.
  - Rationale for translation over addition: the approved direction prefers correcting inconsistent rules over new states or artifact types, and each translation repairs an existing statement in its existing owner.

  Prose walkthrough against the governing rules, normal and adverse. These are manual source walkthroughs of the changed text, not runtime executions of an incident:
  - Normal, S1 and S2: an incident with a confirmed observable failure signature and sufficient evidence but an undetermined cause reaches admission. Expected: admission proceeds on the signature and the cause cell records `undetermined` with its scope limitation. Observed in the candidate: the admission trigger in the skill summary, step 6 and the operational gate all key on the verified signature with sufficient evidence, and the `Root cause` field contract admits `undetermined` with the applicable scope limitation and excludes an unevidenced cause.
  - Normal, S3: a second incident confirms the signature against an existing row while its cause stays undetermined. Expected: the case pointer is appended and nothing else changes. Observed: step 6 item 3 appends the case pointer without requiring root-cause confirmation and asserts no root-cause equivalence, promotion, exact identification or fix; item 4 keeps promotion on a second independent confirmed case and leaves `Allow_exact` set deliberately.
  - Normal, S4: mutation remains authorized and outside investigation. Expected: the approval phrase and the destination-permitted capability still gate the mutation, and the investigate step performs no mutation. Observed: both conditions remain in the step 6 preamble, which also states that step 6 is the only place a register is mutated; the investigate step and its gate state the same boundary.
  - Normal, S5 and S6: an equivalent row filed under a differently spelled module is reused or updated rather than duplicated, and the registers are rechecked immediately before the approved mutation, with a materially changed proposal requiring a fresh approval. Observed: the skill, the admission paragraph, the duplicates rule and the field contracts state the equivalence criterion, the distinct-problem separation and the recheck with fresh approval.
  - Normal, S7 and S8: the pack obligations appear once and other documents reference the owner. Observed: the contract is defined only in `diagnostic-guidance.md`; a repository search for the previous characterization returns no match, and every other site now names the owner.
  - Normal, S9: a legitimate later confirmation updates the same row. Expected: the identifier is kept and the promotion criterion and `Allow_exact` handling are unchanged. Observed: the admission paragraph keeps the identifier and the promotion sentence is retained verbatim.
  - Normal, S10: an escalated incident with an undetermined cause closes. Expected: the durable record states the undetermined cause with its limitation and an escalation that implies no required corrective action. Observed in the ticket-record template, the synthesis step and the unchanged escalation contract.
  - Adverse, a repeated signature is treated as a second confirmed case: guarded by the step 6 promotion item, the admission paragraph and the close-out checklist line, each stating that a repeated observable signature alone is neither a confirmed case nor a promotion trigger.
  - Adverse, the row's existence is read as root-cause confirmation: guarded by the `Root cause` field contract, the admission paragraph's no-assertion clause, the structural branch's no-equivalence clause and the synthesis step's instruction to state non-determination rather than an unevidenced cause.
  - Adverse, a pack accumulates exploratory work or presents a reconstructed operation as validated: guarded by the contract's exclusion and distinction clauses.
  - Adverse, two distinct problems sharing a symptom are merged: guarded by the skill's item 2, the admission paragraph and the duplicates rule.
  - Adverse, a register is mutated during investigation: guarded by the step 6 preamble and the investigate step and its gate.
  - Adverse, a stale approval is reused after the proposal materially changed: guarded by the recheck and fresh-approval clause in the step 6 preamble.

  Verification, actual commands and observed results:
  - `pnpm --dir .agents/skills/incident-workflow exec vitest run` — exit 0, 22 files and 139 tests passed, rerun after the self-review correction.
  - `pnpm --dir cli/aicore test` — exit 0, 30 files and 278 tests passed with 1 skipped.
  - `pnpm --dir cli/aicore test:e2e` — exit 0, 20 files and 34 tests passed, rerun after the self-review correction.
  - `pnpm verify` — exit 0; Biome checked 444 files with no fixes, Oxlint reported nothing, and every workspace typecheck completed.
  - `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` — exit 0, every record ok including this one.
  - `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features` — exit 0, `incident-handling.md` reports status achieved.
  - `pnpm aicore check` — not applicable to this delivery. The command requires a destination directory, a bindings file and a pinned source revision; this repository is the source, the user excluded destination repositories, and no commit was authorized, so the guarantee it establishes, destination drift against a pinned revision, cannot be exercised here. The changed shared files are the source's own content and reach a destination through a later synchronization.

  Self-review under the code-review skill, Mode A and author-performed, never independent verification: one finding, corrected in place. `references/analysis/02-investigate.md` referenced "step 6" by number in two places, while every other cross-reference in that template names a file or an owner, and the template is copied into a ticket working set and can be read without the skill. Both references now name the incident-workflow register-admission step. No other finding is evidenced across the nine changed paths; the pack contract is defined once and referenced elsewhere, the changed lines each serve an approved correction, and no dead code, duplicated contract or scope drift was found.

  Durable feature record account for `odd/features/incident-handling.md`: R7 to R11 are added for the admitted capabilities, each ticked because the change delivers it and its walkthrough and checks establish it. R1 is affected by the admission and occurrence change and was re-verified; its tick stands. R2 to R6 are unaffected and were not re-verified. No requirement was reworded or retired.

  Outstanding: none for this delivery. The four task rows are carried to `done` by the work-unit commit named in the closing entry below.

- L5 — Close: 2026-12-03 — the approved corrections are delivered and verified in commit `00591791046f650335493e74aeb16b82462d37ac` on branch `fix/incident-workflow/align-diagnostic-admission`; the requirement account, prose walkthrough, verification results and self-review outcome are in L4, and the durable requirements are in `odd/features/incident-handling.md`. Zero findings remain open and every applicable check passed; `pnpm aicore check` was not applicable to this delivery, as recorded in L4. No push, pull request or merge was performed, and this closure edit is carried by the follow-up commit on the same branch.

