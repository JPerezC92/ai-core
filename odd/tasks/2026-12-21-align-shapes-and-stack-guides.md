# Align shapes and stack guides

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-21
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-21
> **Objective:** Align the application shapes and language stack guides with the hardened C1–C15 implementation and T1–T36 testing contracts without touching `.opencode/`: framework-neutral frontend and scripts shapes, C15 and updated C11 mappings across every implementation guide, NestJS business-owned errors, mapping functions and runtime-private fields, neutral React presentation rules, TypeScript Scripts/CLI test boundaries, T8 test-distribution propagation, deterministic factory allowance and the Stack guides parity index.
> **Branch:** docs/core/align-shapes-and-stack-guides
> **Delivery:** One feature branch and one pull request against `origin/main`, pushed over SSH and opened through the authenticated GitHub CLI without merging.
> **Runner:** `pnpm verify:full`, `node .agents/skills/op-skill-creator/scripts/check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json` on the edited Markdown files, `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features` and `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`.

## Specs

- S1 — The application shapes remain language- and framework-agnostic: the scripts shape names no Python-specific `TypedDict`, and the frontend shape uses no React Hook or `hooks/` terminology, separating `application/` operation modules from the `bindings/` presentation binding while the React guide maps its native `hooks/` folder. Acceptance: read `implementation/shapes/scripts.md`, `implementation/shapes/frontend.md` and `implementation/stacks/typescript/react.md` and confirm the terms and folder separation.
- S2 — Every implementation stack guide (`_template.md`, `python.md`, `typescript/nestjs.md`, `typescript/react.md`, `typescript/scripts.md`) maps C15 and the updated C11 in its body and Obligation mapping table, covering named constants and closed vocabularies, deterministic boundaries, one-time configuration, boundary logging and timeouts, acyclic and cross-feature limits, validation and failure hygiene, no source secrets and per-deployable-unit level declaration in `AGENTS.md`; the NestJS guide uses business-owned error codes without HTTP-coupled suffixes or global error buckets, mapping functions instead of a static-only adapter class and runtime-private `#field` storage; the React guide contains no hardcoded Tailwind, shadcn or sonner UI styling rules. Acceptance: run the content assertions over the five implementation guides and the two corrected guides and confirm every check passes.
- S3 — The testing template and both testing stack guides propagate the hardened T2 L1/L2-only parser and pure-rule unit targets and the T8 `unit > integration > end to end` distribution with `EXCEPTION REQUIRED` into body and parity table; the TypeScript testing guide covers scripts/CLI operation, adapter and assembled entry-point boundaries and allows deterministic factories alongside `faker`; the testing architecture Stack guides parity index records the reviewed changes. Acceptance: run the content assertions over the testing guides and `testing/architecture.md` and confirm every check passes.
- S4 — The change is verified by `pnpm verify:full`, `check_markdown_text.ts` on every edited Markdown file, both ODD validators, and a diff check confirming `.opencode/` is untouched. Acceptance: all commands exit 0 and the branch diff contains no `.opencode/` path.

## Tasks

- T1 | S1, S2, S3, S4 | inline (architecture shape, stack and testing documentation alignment and ODD record form one coherent documentation change) — Cipher 🔓 (Lead Orchestrator) | done | commit: 164dec9ad47c1f3113bcfbfc81d5475367b6fbb5

## Obligation accounting

| Original obligation | Disposition | New owner and rationale |
| --- | --- | --- |
| `TypedDict` referenced in the agnostic scripts shape | Retired | `implementation/shapes/scripts.md` now names language-agnostic data-only records. |
| React `Hook` and `hooks/` terminology and operation classes placed inside the binding folder in the agnostic frontend shape | Revised | `implementation/shapes/frontend.md` uses `application/` for operations and `bindings/` for the presentation binding; `stacks/typescript/react.md` maps its native `hooks/` folder. |
| C15 and updated C11 absent or stale in the implementation stack guides and obligation tables | Added | Every implementation guide maps C15 and the per-deployable-unit C11 in body and table. |
| NestJS errors registered in global `shared/domain/errors` buckets with HTTP-coupled suffixes and `ERROR_CODES` | Revised | Each error concept owns its stable code constant and message factory; HTTP status mapping stays at the controller/filter boundary without HTTP-named codes. |
| NestJS adapter as a static-only `{Entity}Adapter.toDomain()` class | Revised | Adapters export one explicit outside-record-to-domain mapping function. |
| NestJS entity storage described as `private readonly` without runtime note | Revised | Entity mappings use runtime-private `#field` storage and state that TypeScript `private` is erased at runtime. |
| React guide prescribing Tailwind classes, shadcn dialogs and sonner toasts | Retired | Neutral presentation and controlled-dialog rules replace package-specific styling and notification prescriptions. |
| TypeScript testing guide omitting scripts/CLI test boundaries | Added | Scripts/CLI use-case, adapter and assembled-entry-point boundaries are mapped in the body, diagrams and parity table. |
| T8 distribution ordering and `EXCEPTION REQUIRED` absent from testing guides and templates | Added | All testing guides and the template state the distribution, reporting rule and parity-row citation. |
| Testing guides leaving parser and pure-rule unit targets available at L3 | Revised | Python and TypeScript guides and the template restrict those targets to L1 and L2 under T2. |
| TypeScript testing guide requiring faker and forbidding deterministic factories | Revised | Deterministic fixed values are permitted alongside faker under T15. |
| Testing architecture Stack guides index not recording the new guide reviews | Updated | Both index rows and the 2026-12-21 review paragraph record the changes. |
| `.opencode/` configuration | Unchanged | The change touches only architecture documentation and its ODD task record. |

## Log

- L1 — Authorization: this is part 2 (`align-shapes-and-stack-guides`) of the approved architecture-review plan (AIC-62), with `review_skills_layout` split-dedicated, `entity_unit_testing` l3-usecase-only, `complexity_scope` per-deployable-unit and Careful review for all three parts. Repository content is in English; `.opencode/` stays untouched; branch and commit names follow project convention.
- L2 — Pre-edit state: branch checked out clean at `453c483`; shapes, implementation stack guides, testing stack guides and the testing parity index read before editing; live-validation scenarios S1–S6 were recorded before the first edit.
- L3 — Implementation at `164dec9`: removed `TypedDict` from the scripts shape and React Hook/`hooks/` terminology from the frontend shape (now `application/` operations and `bindings/` presentation binding with React native `hooks/` mapping); mapped C15 and updated C11 in `_template.md`, `python.md`, `typescript/nestjs.md`, `typescript/react.md` and `typescript/scripts.md`; fixed NestJS business-owned error codes, mapping functions and `#field` storage; removed hardcoded Tailwind/shadcn/sonner rules from React; added Scripts/CLI unit, integration and end-to-end boundaries, L1/L2 unit-target restriction, T8 distribution with `EXCEPTION REQUIRED`, deterministic factory allowance and Stack guides parity index updates across the testing guides, template and testing architecture.
- L4 — Verification at `164dec9`: `pnpm verify:full` exited 0 (evidence: `verify-full-164dec9.log`); `check_markdown_text.ts` exited 0 on all 11 edited Markdown files; content assertions for S1–S5 exited 0 (evidence: `parts2-quick-assertions.log`); `validate_feature_file.ts odd/features` and `validate_feature.ts odd/tasks` exited 0; the branch diff contains no `.opencode/` path.
- L5 — Close: 2026-12-21. Disposition: completed. All four specs S1–S4 are verified at implementation commit `164dec9`; this closure edit is the record-only commit; delivery proceeds on branch `docs/core/align-shapes-and-stack-guides` through one pull request against `origin/main` after the Careful review and proof handoff complete, without merging.
- L6 — Review repairs: applied the five auto-fix findings without new scope: bound the per-deployable-unit C11 declaration in Applicability across the template and four concrete implementation guides; replaced copied C15 import rules with stack-specific public-module examples and copied T8 prose with pytest and Vitest/Playwright counting; limited `DomainError` assertions to backend use cases and matched scripts/CLI returned errors by discriminant or code; made the CLI end-to-end example assert exact `stdout` and empty `stderr`; and preserved controlled-modal behavior without prescribing a UI library.
- L7 — Review repairs (second round): corrected the four cross-feature import examples to use each guide's concept folder (`domain/order/`), state the L2/L3 scope and present the owning feature's public domain contract, port and operation as non-exclusive options, per B4/P4/F4 and C15.
