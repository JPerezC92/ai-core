# Consolidate durable feature files

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-15
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-15
> **Objective:** Rewrite `odd/features/` from 22 fragmented, partially misnamed or stale documents into 16 enduring capability contracts with capability names, preserving every still-valid requirement, recording full requirement traceability, and adding an end-to-end catalog validation test.
> **Branch:** refactor/odd/consolidate-durable-features
> **Delivery:** One feature branch (`refactor/odd/consolidate-durable-features`) and one pull request against `origin/main`, pushed over SSH and opened via `gh` without merging. Commit `503ec53` delivers the 22-to-16 durable feature consolidation and the source-local `cli/aicore/tests/e2e/durable-feature-catalog.test.ts` regression suite. This closure commit completes the 264-requirement obligation accounting and closes the record before publication.
> **Runner:** `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`, `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`, `pnpm verify`, `pnpm verify:full`

## Specs

- S1 — `odd/features/` contains exactly 16 durable capability files named for enduring capabilities, incorporating the user's two boundary choices: `workspace-toolchain.md` consolidates `toolchain-versioning.md` and `typescript-testing.md`, and `architecture-contract.md` splits into `implementation-architecture.md` and `testing-architecture.md`. Acceptance: run `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`; exit 0 with exactly the 16 target capability files reported `ok` and zero legacy retired filenames remaining.
- S2 — Every still-valid requirement from the 22 original files (264 requirements total) is preserved in its proper capability owner, obsolete or task-only rules identified by the audit are dropped (keeping post-PR-#264 enduring `toolchain-versioning.md` R7), factual drift is reconciled against the current repository, and every original requirement's destination or retirement rationale is recorded in `## Obligation accounting`. Acceptance: audit all 264 original `R#` entries against `## Obligation accounting` and the 16 rewritten files; zero valid requirements are unaccounted for and zero retired/task-only rules remain.
- S3 — Standard-adoption marks (`upstream`, `local`, and compounds) appear only where a feature adopts a named external standard (`organic-driven-development.md`), and every requirement tick accurately reflects verified current state without fabricating passing ticks for unverified requirements. Acceptance: run the catalog test and inspect all 16 files; only `organic-driven-development.md` carries standard-adoption marks, and unverified requirements remain unticked (`accepted-debt-register.md`, `development-tooling-standards.md`, `mcp-integration.md`, `testing-architecture.md` report `partial`).
- S4 — A source-local end-to-end regression test under `cli/aicore/tests/e2e/` exercises the real `validate_feature_file.ts` CLI over `odd/features/`, fails before consolidation (RED), passes after consolidation (GREEN), and passes ten consecutive runs without retries, without introducing source-only assertions into distributed `.agents/skills/`. Acceptance: observe RED against the pre-consolidation 22-file directory, GREEN after consolidation, and 10/10 consecutive passing runs of the new test.
- S5 — `.opencode/` remains completely untouched, and all repository verification gates (`pnpm verify`, `pnpm verify:full`, and both ODD validators) pass cleanly. Acceptance: `git diff --name-only origin/main...HEAD` lists zero paths under `.opencode/`, and `pnpm verify`, `pnpm verify:full`, `validate_feature.ts odd/tasks`, and `validate_feature_file.ts odd/features` all exit 0.

## Tasks

- T1 | S4 | inline (source-local e2e test pinning the consolidated catalog via the real feature-file validator CLI) — Cipher 🔓 (Lead Orchestrator) | done | commit: 503ec53
- T2 | S1, S2, S3, S5 | inline (rewriting, merging, splitting, renaming and retiring the 22 `odd/features/` files into the 16 enduring capability files is one coherent contract-consolidation outcome) — Cipher 🔓 (Lead Orchestrator) | done | commit: 503ec53

## Obligation accounting

Original inputs are `origin/main` at `18ad4e3` across all 22 files in `odd/features/` (264 requirements total: 257 ticked, 7 unticked). Candidate is commit `503ec53` across 16 consolidated files in `odd/features/` (239 requirements total: 234 ticked, 5 unticked; 12 `achieved`, 4 `partial`). Every one of the 264 original requirements is accounted for below, plus 4 newly added enduring MCP integration requirements (`mcp-integration.md` R5–R8) verified against the live checkout.

| Original source | Original R# | Disposition | Candidate owner and rationale |
| --- | --- | --- | --- |
| `accepted-debt-register.md` | R1, R5 | Merged | `accepted-debt-register.md` R1; deduplicated overlapping mandatory entry fields while keeping traceability link, deferral reason, impact, evidence, criteria and explicit decision. |
| `accepted-debt-register.md` | R2–R4 | Retained | `accepted-debt-register.md` R2–R4 verbatim; R2 stays unticked (`partial`). |
| `agent-execution-permissions.md` | R1–R3 | Moved | `agent-roles-and-permissions.md` R8–R10 verbatim. |
| `agent-execution-permissions.md` | R4 | Translated & merged | `agent-roles-and-permissions.md` R11; aligned with OpenCode command-layer enforcement versus Cursor workflow-contract reality, deduplicating `agent-workforce.md` R8 and `simplify-git-workflow.md` R5, R8. |
| `agent-execution-permissions.md` | R5 | Merged | `agent-roles-and-permissions.md` R12; combined with `agent-workforce.md` R8 and `simplify-git-workflow.md` R16 user-only merge boundary. |
| `agent-execution-permissions.md` | R6–R7 | Moved | `agent-roles-and-permissions.md` R13–R14 verbatim. |
| `agent-execution-permissions.md` | R8 | Retired | Warden's static permission comparison was retired with specialist roles in PR #217; zero live code references exist. |
| `agent-workforce.md` | R1–R7 | Moved & cleaned | `agent-roles-and-permissions.md` R1–R7; removed ungrounded marks because AICore's roster/permission contract is repository-native (ODD divergence remains marked in `organic-driven-development.md`). |
| `agent-workforce.md` | R8 | Deduplicated | Covered by `agent-roles-and-permissions.md` R11–R12. |
| `agent-workforce.md` | R9 | Moved | `workspace-toolchain.md` R9; relocated dependency-surface review beside workspace dependency governance. |
| `architecture-contract.md` | R1–R8 | Split | `implementation-architecture.md` R1–R8; dropped ungrounded standard marks (repository-native `C1`–`C14` contract). |
| `architecture-contract.md` | R9–R15 | Split | `testing-architecture.md` R1–R7; dropped ungrounded `local` marks (repository-native `T` contract). |
| `architecture-contract.md` | R16 | Split | `implementation-architecture.md` R9. |
| `architecture-contract.md` | R17 | Split | `testing-architecture.md` R9; preserved honestly unticked (`partial`). |
| `architecture-contract.md` | R18–R23 | Split | `implementation-architecture.md` R10–R15. |
| `architecture-contract.md` | R24 | Split | `testing-architecture.md` R8. |
| `architecture-contract.md` | R25–R29 | Split | `implementation-architecture.md` R16–R20. |
| `cheapest-test-boundary.md` | R1–R4 | Merged | `testing-architecture.md` R10–R13; absorbed `T8` rules into the testing peer, keeping R1 (`testing-architecture.md` R10) unticked (`partial`). |
| `code-style-enforcement.md` | R1–R9 | Renamed | `development-tooling-standards.md` R1–R9 verbatim. |
| `code-style-enforcement.md` | R10 | Retired | Task/PR commit-mixing discipline, not an enduring capability contract. |
| `code-style-enforcement.md` | R11–R16 | Renamed | `development-tooling-standards.md` R10–R15 verbatim. |
| `core-sync-source-lifecycle.md` | R1–R6 | Deduplicated & merged | `core-synchronization.md` R1, R17, R24, R26, R27, R33; 100% overlap with R3/R6 nuances ("without a separate enrollment command" and dropping inventory entry on retirement) folded into R24. |
| `core-synchronization.md` | R1–R14, R17–R23, R25–R36 | Retained | `core-synchronization.md` R1–R14, R17–R23, R25–R36 unchanged. |
| `core-synchronization.md` | R15 | Harmonized | `core-synchronization.md` R15; harmonized with R36 unit-scoped always-loaded instruction delivery. |
| `core-synchronization.md` | R16 | Translated | `core-synchronization.md` R16; replaced Python-migration wording with enduring native Node.js TypeScript runtime contract. |
| `core-synchronization.md` | R24 | Enriched | `core-synchronization.md` R24; absorbed `core-sync-source-lifecycle.md` R3 and R6 nuances. |
| `durable-feature-file.md` | R1 | Retired | Self-existence bootstrap task check for `odd/features/durable-feature-file.md`. |
| `durable-feature-file.md` | R2–R7 | Merged | `organic-driven-development.md` R29–R34 (`local`); R34 aligned with `SKILL.md` L35 uncertainty-unticking rule. |
| `incident-handling.md` | R1–R11 | Retained | `incident-handling.md` R1–R11 unchanged. |
| `instruction-context.md` | R1–R3, R5–R10 | Renamed | `instruction-loading.md` R1–R9 verbatim. |
| `instruction-context.md` | R4, R12 | Moved | `core-synchronization.md` R37–R38; distribution invariants moved to synchronization owner. |
| `instruction-context.md` | R11 | Moved | `git-workflow.md` R10; Herald session continuation moved to Git workflow owner. |
| `mcp-server-launch.md` | R1–R4 | Renamed & broadened | `mcp-integration.md` R1–R4 (R1 stays unticked, `partial`); broadened with verified enduring contracts R5–R8 (distribution filtering and Cursor omission, privacy and secret-file boundaries, Windows CI verification, and OpenCode tool-permission denials). |
| `organic-driven-development.md` | R1, R3–R19 | Retained | `organic-driven-development.md` R1, R3–R19; intro explicitly names official ODD adoption grounding the standard marks. |
| `organic-driven-development.md` | R2 | Reconciled | `organic-driven-development.md` R2; updated from stale `local · conflicts` step-1 restart to `upstream · local detail` incremental reassessment matching `SKILL.md` L89 and `agent-workflow.md` L142–153, ticked `[x]`. |
| `organic-driven-development.md` | R20–R22 | Retired | Mandatory specialist reviewer and document-audit dispatch rules retired in PR #217 per `agent-workflow.md` L122. |
| `organic-driven-development.md` | R23–R29, R31 | Retained | `organic-driven-development.md` R20–R26, R28 unchanged. |
| `organic-driven-development.md` | R30 | Reconciled | `organic-driven-development.md` R27; ticked `[x]` after verifying `validate_feature.ts` enforcement and 11 passing tests in `feature-disposition.test.ts`. |
| `pr-publication.md` | R1–R9, R11–R13 | Renamed | `pull-request-publication.md` R1–R12; R3, R8, R9 absorb non-duplicate nuances from `simplify-git-workflow.md` R7, R9, R14, R15. |
| `pr-publication.md` | R10 | Moved | `agent-skills.md` R5; standalone skill-utility packaging belongs to skills owner. |
| `simplify-git-workflow.md` | R1, R10 | Retired | Migration-closure items for the retired cleanup validator skill and registry entry. |
| `simplify-git-workflow.md` | R2–R4, R6, R11, R17–R20 | Renamed | `git-workflow.md` R1–R9. |
| `simplify-git-workflow.md` | R5, R8, R16 | Deduplicated | Owned by `agent-roles-and-permissions.md` R11–R12. |
| `simplify-git-workflow.md` | R7, R9, R12, R14, R15 | Moved & merged | `pull-request-publication.md` R3, R5, R8, R9, R13; stray `local` mark on R7 removed. |
| `simplify-git-workflow.md` | R13 | Moved | `agent-skills.md` R5; cross-skill isolation and single validation schema packaging rule. |
| `skill-authoring.md` | R1–R2 | Merged | `agent-skills.md` R1–R2 verbatim. |
| `standalone-skill-utilities.md` | R1–R3 | Translated & merged | `agent-skills.md` R3–R5; rewritten as enduring standalone TypeScript skill-utility contract without Python-migration wording. |
| `standalone-skill-utilities.md` | R4–R5 | Retired | Closed Python-to-TypeScript migration criteria; zero `.py` files remain under `.agents/skills/` or `cli/`. |
| `technical-collaboration.md` | R1–R7, R9–R11 | Retained | `technical-collaboration.md` R1–R7, R9–R11 verbatim. |
| `technical-collaboration.md` | R8, R12 | Polished | `technical-collaboration.md` R8 (replaced legacy "specialist" phrasing with delegated-work/other-role wording) and R12 (named the three-message taxonomy: `Progress`, `Findings or blocked`, and `Completion`). |
| `toolchain-versioning.md` | R1, R3–R7, R9–R10 | Consolidated | `workspace-toolchain.md` R1–R8 per user choice; post-PR-#264 enduring R7 preserved as R6. |
| `toolchain-versioning.md` | R2 | Moved | `agent-skills.md` R6; distributed skill catalog adoption belongs to skills owner. |
| `toolchain-versioning.md` | R8 | Retired | PR version-upgrade slicing discipline, not an enduring capability contract. |
| `typescript-module-resolution.md` | R1–R8 | Merged | `development-tooling-standards.md` R16–R23; R6 (`development-tooling-standards.md` R21) preserved honestly unticked (`partial`). |
| `typescript-testing.md` | R1–R5 | Consolidated | `workspace-toolchain.md` R10–R14 per user choice; erroneous `upstream` mark on R4 removed. |
| `typescript-testing.md` | R6 | Retired | Runner-migration preservation criterion, task-only. |
| `verification-contingency.md` | R1–R10 | Retained | `verification-contingency.md` R1–R10 unchanged. |

## Log

- L1 — Authorization and user intent. Grounded in the critical audit of `odd/features/` and the user's approval to perform the cleanup with two boundary selections: (1) consolidate `toolchain-versioning.md` and `typescript-testing.md` into `odd/features/workspace-toolchain.md` (16 capabilities total), and (2) split `architecture-contract.md` into `implementation-architecture.md` and `testing-architecture.md` (with `cheapest-test-boundary.md` absorbed into `testing-architecture.md`). The user's request, translated from Spanish:

````text
Verify the odd/features documents: some of them do not follow what is defined for a feature, contain task-oriented content or partial names instead of capability names, and some files duplicate the same feature. Perform a critical analysis and consolidate them so what the project supports is preserved.
````

- L2 — Pre-edit reconciliation against `origin/main` (`18ad4e3`): PR #264 (`refactor(mcp): remove the System One MCP server`) already landed and rewrote `odd/features/toolchain-versioning.md` R7 into an enduring workspace-package rule ("Every workspace package is installed by the single workspace installation, has no lockfile of its own, and is covered by the recursive workspace commands without a special-case invocation."), so R7 is preserved in `workspace-toolchain.md` rather than dropped. Also noted `.opencode/opencode.jsonc` configures `chrome-devtools` with `--no-usage-statistics`, `--no-performance-crux`, and `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS=1` (not `npm_config_ignore_scripts`), so `mcp-integration.md` reflects actual configuration. Routine task-retirement check (`retirement_check.ts odd/tasks`) reported 4 eligible records from 2026-12-05 through 2026-12-07; left untouched to keep this pull request strictly scoped to the `odd/features/` consolidation.
- L3 — RED proof before consolidation: `pnpm --dir cli/aicore exec vitest run --config vitest.e2e.config.ts tests/e2e/durable-feature-catalog.test.ts` exited 1 with 2/2 failures against untouched `18ad4e3` (22 legacy feature files instead of 16 capabilities; 4 repository-native files carrying ungrounded standard marks alongside `organic-driven-development.md`).
- L4 — Implementation and verification at commit `503ec53`: consolidated 22 files into 16 durable capability contracts (239 requirements: 234 ticked, 5 unticked; 12 `achieved`, 4 `partial`), removed the 16 retired legacy filenames, added `cli/aicore/tests/e2e/durable-feature-catalog.test.ts`, and completed Mode A self-review (removed one tautological helper comment and re-verified). Results: `validate_feature_file.ts odd/features` exited 0 (16/16 ok); `pnpm verify` exited 0 (Biome 407 files, Oxlint 0 warnings / 0 errors across 281 files, 7/7 workspace typechecks, dependency drift 0 violations across 31 checks); `pnpm verify:full` exited 0 (721 tests across 111 files in 7 workspace packages + 28 CLI e2e tests across 9 files); 10/10 consecutive runs of `durable-feature-catalog.test.ts` passed with zero retries; zero files changed under `.opencode/`; zero stale references to retired filenames outside historical `odd/tasks/`.
- L5 — Close: 2026-12-15. Disposition: completed. All five specs S1–S5 are verified at commit `503ec53` with full 264-requirement obligation accounting above, zero open findings, and no independent review requested (verification is automated plus Mode A self-review). Delivery proceeds on branch `refactor/odd/consolidate-durable-features` through one pull request against `origin/main` without merging.
