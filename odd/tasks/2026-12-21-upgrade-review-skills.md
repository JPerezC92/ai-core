# Upgrade review skills and routing

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-21
> **Objective:** Split dedicated architecture, code and testing review skills with a monotonic fail-fast order, exact rule-ID citations on every `[FAIL]`, repaired routing pointers and distribution registration, built on the hardened agnostic contracts.
> **Branch:** docs/skills/upgrade-review-skills-and-routing
> **Delivery:** One feature branch and one pull request against `origin/main`, pushed over SSH and opened through the authenticated GitHub CLI without merging.
> **Runner:** `pnpm verify:full`, `node .agents/skills/op-skill-creator/scripts/check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json` on edited Markdown files, `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` and `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`.

## Specs

- S1 — Split dedicated review skills: `architecture-review` audits `C1`–`C14` plus structural `C15` (`C11` complexity, `C8` domain richness and anti-anemia, `C1`/`C12`/`C13` boundaries, env/config at composition, no domain logger IO, no circular or cross-feature reach-ins) and shapes/guides as pass 1; `code-review` focuses on correctness, local `C15` magic strings and numbers, silent catches, function hygiene, source-code boundary security, scope and dead code as pass 2; `test-review` audits `T1`–`T21` and the final `T8` distribution verdict (`COMPLIANT`/`EXCEPTION REQUIRED`/`UNVERIFIED`) as pass 3. Each stays around 70–130 lines, under 500 lines and 5,000 tokens, cites `Mode A`/`Mode B` in `code-review` instead of duplicating it, and requires exact `file:line` and `C#`/`B#`/`F#`/`P#`/`T#` citations on every `[FAIL]`. Acceptance: read each `SKILL.md` and confirm every mandated group, citation and size bound.
- S2 — Routing documents codify the monotonic fail-fast order `1) architecture-review → 2) code-review → 3) test-review` over touched surfaces only, with specialized triggers unchanged (`dependency-review` before install, `visual-review` on rendered surfaces, `instruction-conflict-review` on project instructions): `.aicore/core/knowledge/agent-workflow.md` (including the repaired line 181 pointer), `.aicore/core/knowledge/agent-contract.md` lines 29, 48, 56 and 80, `.agents/skills/odd-workflow/SKILL.md` line 176, and `README.md` line 32. Acceptance: read all five locations and grep the routing documents and skills; every pointer names the dedicated skills in order and no stale "code-review skill's testing section" pointer remains in them.
- S3 — Distribution registration: `.agents/skills/architecture-review/` and `.agents/skills/test-review/` are cleared in `distribution-clearance.json` with mode `raw` and unit `development`, and `odd/features/agent-skills.md` records and ticks the review-skill requirement. Acceptance: inspect the registry, validate it, and run the CLI distribution suites.
- S4 — Verification and dogfooding: `pnpm verify:full`, `check_markdown_text.ts`, the ODD validators and `instruction-conflict-review` succeed; a read-only application of the new rubrics to `.agents/skills/incident-workflow/scripts/incident_workflow_pkg/domain/{problem,rules}.ts` reports `[FAIL]` findings citing `C15` and `C8` with exact `file:line`; `.opencode/` is untouched. Acceptance: record exit status 0 for each check and keep the dogfooding transcript as evidence.

## Tasks

- T1 | S1, S2, S3, S4 | inline (coherent distributed skill, routing and registry change) — Cipher 🔓 (Lead Orchestrator) | in progress | commit: pending

## Obligation accounting

| Original obligation | Disposition | New owner and rationale |
| --- | --- | --- |
| Single review rubric applied in Mode A or Mode B (`code-review`) | Retained | `code-review` remains the single owner of the Mode A / Mode B protocol, the independent-reviewer packet and report vocabulary; the new skills cite it instead of duplicating it. |
| Correctness, consistency, scope, dead code, behaviour/evidence, coverage and residual risk | Retained | Kept in the `code-review` rubric. |
| Testing-architecture conformance pointer to `testing/architecture.md` | Translated | Dedicated `test-review` owns `T1`–`T21` and the final `T8` verdict; `code-review` still points to the owner text and the dedicated skill. |
| Broken pointer "the `code-review` skill's testing section" in `agent-workflow.md:181` | Retired | Replaced with the `test-review` pass-3 pointer; the referenced section never existed. |
| Implementation-architecture review folded into `code-review` | Translated | Structural `C1`–`C14` and structural `C15` move to dedicated `architecture-review` pass 1. |
| Local code-quality and security checks absent from review skills | Expanded | `code-review` adds local `C15` magic strings and numbers, silent catches, function hygiene, source-code boundary security and the exact rule-ID citation mandate. |
| Review skill catalog naming only `code-review`, `dependency-review` and `visual-review` | Revised | Routing documents name `architecture-review`, `code-review`, `test-review`, `dependency-review` and `visual-review` with the monotonic fail-fast order over touched surfaces. |

## Log

- L1 — Authorization: this is part 3 (`upgrade-review-skills-and-routing`) of the approved architecture-review plan with `review_skills_layout` split-dedicated, `entity_unit_testing` l3-usecase-only, `complexity_scope` per-deployable-unit and Careful review. Repository content stays in English; `.opencode/` stays untouched; branch and commit names follow project convention.
- L2 — Pre-edit state: branch checked out clean at merged part 1 `453c483`; branch renamed to `docs/skills/upgrade-review-skills-and-routing`; architecture and testing contracts, existing review skills, routing documents, distribution registry and ODD validators read before editing.
- L3 — Implementation draft: added `architecture-review` and `test-review` skills, refocused `code-review`, documented the monotonic fail-fast order in `agent-workflow.md`, `agent-contract.md`, `odd-workflow/SKILL.md`, `README.md` and the skills, registered both new skills under `development`, and updated `odd/features/agent-skills.md`.
