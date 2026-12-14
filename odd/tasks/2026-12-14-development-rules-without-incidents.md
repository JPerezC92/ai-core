# Development rules without incidents

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-14
> **Objective:** The distributed development content neither names nor depends on incident content: the register-first identification, the catalog-identified rules and the incident navigation rows live in the incident unit only, the baseline documents keep a conditional pointer, and a development-only installation leaves no reference pointing at absent content.
> **Branch:** fix/core-sync/deliver-incident-rules-with-incident-unit
> **Delivery:** One branch and its pull request, reviewed before any merge; the merge goes through the pull request. The change moves shared rule text into a new incident-unit document, rewrites the baseline lines that named incident content, corrects the independence documentation and the incident symptom row, registers the new document, and travels with its guards and tests. The OpenCode configuration files stay unchanged.
> **Runner:** `pnpm --dir cli/aicore test`, `pnpm --dir cli/aicore test:e2e`, `pnpm verify`

## Specs

- S1 — A development-only installation from this checkout holds no incident-unit content and no reference to it. Acceptance: install with `--unit development` and scan every delivered file for `incident-workflow`, `escalation-policy` and `diagnostics/`; zero files match, every pointer to `incident-handling` in the shared documents states that the incident unit must be installed, and `check` reports `current (units: baseline, development)`.
- S2 — A full installation still routes formal incident work through the incident-unit document. Acceptance: install with no unit; the delivered `agent-contract` and `agent-workflow` name `incident-handling`, that delivered document carries the register-first rules and both incident navigation rows, the incident skill is delivered, and the shared `agent-rules` keeps the version-first and stop-and-ask rules without catalog identifiers.
- S3 — The incident unit names no development skill. Acceptance: scan incident-unit content for development skill names; S-04 describes the dependency-health check without naming `dependency-review`, and the escalation policy points to the moved register-first section.
- S4 — A guard fails when baseline or development-only content names incident content again. Acceptance: add an incident-unit name to a baseline document and run the guard; it fails naming that document, and passes again after the document is restored.
- S5 — The source documentation states the real dependency direction. Acceptance: `distribution-clearance.definition.md` and `README.md` state that development carries no dependency on incident while incident remains unsupported without development, the README stops listing the diagnostic catalogs among shared files, and README's incident entry points to `incident-handling`.

## Tasks

- T1 | S1, S2, S3, S5 | inline (the moved document, its registry row, the rewritten pointers, the corrected source documents and the stale references they leave are one distribution outcome; splitting them would leave an installation inconsistent between commits) — Cipher 🔓 (Lead Orchestrator) | done | commit: e4ada5d
- T2 | S1, S2, S4 | inline (the guards and the two-installation journey observe the same content the change writes, and the source guard reads the registry rows it edits) — Cipher 🔓 (Lead Orchestrator) | done | commit: e4ada5d

## Log

- L1 — Authorization. The user asked for a critical analysis of what else would break while distributing development alone, and approved porting the complete decoupling into this repository. The request, translated from the user's Spanish:

````text
I need a critical analysis of what is missing if what I just reported is not the only thing... Distributing the content as it stands right now is going to cause many errors in the other projects.
````

- L2 — Implementation at commit e4ada5d. The register-first identification, its unexpected-error guidance, the S-01/2 and S-07 rules and both incident navigation rows moved into `.aicore/core/knowledge/incident-handling.md`, cleared in the incident unit; `agent-rules` keeps version-first and stop-and-ask without catalog identifiers and keeps its question-routing rule under its own heading; `agent-contract` and `agent-workflow` keep only conditional pointers that name the incident unit condition; the escalation policy and symptom catalog point at the moved Register-first identification section; S-04 no longer names a development skill; the registry definition and README state the real dependency direction and the README incident entry points to the new owner. `odd/features/core-synchronization.md` gains R36. The full detail is in the committed diff and tests.
- L3 — Guards and their red proof. The baseline guard failed naming `agent-contract.md` when `incident-workflow` was appended, and failed naming `symptoms.md` when `dependency-review` was appended; the development-only end-to-end case failed naming `agent-rules.md` when `incident-workflow` was appended; the full-installation case failed when the navigation heading was removed; every case passed again after restoration.
- L4 — Checks at e4ada5d. `pnpm --dir cli/aicore test` passed 177 tests in 28 files, `pnpm --dir cli/aicore test:e2e` passed 20 tests in 7 files, `pnpm verify` was clean, and both ODD validators passed. Each new test passed ten consecutive runs without a retry.
- L5 — Constraint note. `.opencode/` was left untouched, so the source-local `.opencode/skills/core-sync/SKILL.md` sentence the analysis named for correction remains in place; a follow-up can update it once edits under `.opencode/` are authorized.
- L6 — Blocked: the independent review of the committed version before publication, and the merge through its pull request; live validation runs after the review passes.
- L7 — Review repair at 4f3114a. The source guard now imports the engine's single `excludedFromDistribution` rule instead of keeping a copy, and the development-only journey checks every delivered file's `incident-handling` pointer for the installed-unit condition while keeping the two required-pointer checks. Red proof: an unconditional pointer added to `agent-rules.md` failed the journey naming the file; after restoration it passed. Both repaired guards passed ten consecutive runs; `pnpm --dir cli/aicore test` passed 177 tests in 28 files, `pnpm --dir cli/aicore test:e2e` passed 20 tests in 7 files, and `pnpm verify` was clean at 4f3114a. The `.opencode/skills/core-sync/SKILL.md` note stays under the `.opencode/` constraint. Blocked: the independent review of the repaired version and the merge through its pull request remain open.
