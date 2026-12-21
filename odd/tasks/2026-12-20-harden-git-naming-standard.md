# Harden git naming standard

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-20
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-20
> **Objective:** Unify branch, commit and pull-request naming guidance across the three Git skills, document the canonical ai-core scope catalog and enforce branch and commit-subject naming mechanically in `git-pr check-local`.
> **Branch:** feat/git-pr/harden-naming-standard
> **Delivery:** One feature branch and one pull request against `origin/main`, pushed over SSH and opened through the authenticated GitHub CLI without merging.
> **Runner:** `pnpm --dir .agents/skills/git-pr test`, `pnpm verify:full`, `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`, `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`, and `node .agents/skills/op-skill-creator/scripts/check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json`

## Specs

- S1 — Branch naming guidance in `git-branch-name` (v1.3.0) requires standard English by default, one of the 11 conventional types, a lowercase kebab-case scope, and an imperative lowercase kebab-case description; branch names match `^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)/[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*$`, stay at or below 60 characters, and carry no dots, calendar dates, `inf/` prefix or `deliver-pending-*` catch-all name. Acceptance: read the skill's format and rules and run the branch rule against each listed invalid shape and a conforming name.
- S2 — `git-commit` (v2.1.0) and `git-pr` share the same 11-type decision rubric, English-by-default rule and scope catalog guidance; `git-commit` states that the title is an imperative summary of what the change does with the why in the body, and history never overrides the canonical format when legacy subjects or language drift. Acceptance: read the three skills and confirm the same rubric, language rule and title guidance with no legacy-style exception.
- S3 — `AGENTS.md` documents the canonical ai-core scope catalog (`core-sync`, `core`, `git-pr`, `git`, `odd`, `incident`, `mcp`, `skills`, `deps`, `ci`, `repo`) with destination guidance that each destination project declares its own scope catalog and language override in its own project instructions. Acceptance: read the AGENTS.md section and confirm every canonical scope and the destination guidance are present while distributed skills reference the project catalog rather than hardcoding ai-core scopes.
- S4 — `check-local` validates the checked-out branch name (`BRANCH_NAME_INVALID`) and every non-merge commit subject in the base..HEAD range (`COMMIT_SUBJECT_INVALID`) against the shared naming rules; merge commits are skipped; detached HEAD is refused as `BRANCH_NAME_INVALID`; existing schema, debt, attribution and persistence checks remain intact. Acceptance: run the assembled CLI against disposable repositories with valid and invalid branch names, valid and invalid non-merge subjects, and a non-conforming merge commit, observing exit 0 clean or exit 1 with the documented code.
- S5 — The change adds zero dependencies, leaves `.opencode/` untouched, updates `git-pr` CLI contract references and closes the governing ODD record before publication. Acceptance: inspect the diff for dependency manifests and `.opencode/`, run `pnpm verify:full`, the git-pr suite and both ODD validators.

## Tasks

- T1 | S1, S2, S3 | inline (skill guidance, references and AGENTS.md catalog form one documentation outcome) — Cipher 🔓 (Lead Orchestrator) | done | commit: 8f2ec47
- T2 | S4, S5 | inline (pure naming rules, GitReader port, check-local enforcement and unit/integration/e2e tests form one coherent validation change) — Cipher 🔓 (Lead Orchestrator) | done | commit: 8f2ec47

## Obligation accounting

The original skill guidance obligations are retained, translated or retired as follows under the approved AIC-55 `harden-git-naming-standard` plan:

| Original obligation | Disposition | New owner and rationale |
| --- | --- | --- |
| `git-branch-name`: `type/scope/description`, 11 types, scope guidance, imperative description, suggest-only rule | Retained and sharpened | `git-branch-name` v1.3.0 keeps the format and rules, adds the exact regex, 60-character cap, standard-English default, type decision rubric, project scope catalog and forbidden name shapes. |
| `git-branch-name`: `hotfix` is not a type | Retained | Unchanged in v1.3.0. |
| `git-commit`: `type(scope): summary`, 11 types, 72-character cap, optional `!` with `BREAKING CHANGE:` footer, memory-only message and no attribution | Retained | `git-commit` v2.1.0 keeps every rule and adds the same rubric, English default and scope catalog guidance. |
| `git-commit`: match the style already in history including language | Narrowed | Step 4 uses history only for scope vocabulary and body grouping; the canonical format and English default win over malformed legacy subjects or language drift. |
| `git-commit`: the title carries the why and the diff shows the what | Retired | Contradicted Conventional Commits 1.0.0; the title now states what the change does in the imperative mood and the body carries the why and context. |
| `git-pr`: one living JSON input, validation, canonical body, attribution and persistence verification, debt-register check | Retained | Unchanged in v6.1.0; `odd/features/pull-request-publication.md` R1–R13 still hold. |
| `git-pr`: naming rules | Translated and expanded | `SKILL.md`, `_pr-publication-input.md` and `_pr-evidence-format.md` state the English default, shared rubric, scope catalog and the new `BRANCH_NAME_INVALID` and `COMMIT_SUBJECT_INVALID` checks. |
| `AGENTS.md` project bindings | Translated | New Git naming conventions section documents the ai-core scope catalog and destination guidance without editing `.opencode/`. |

## Log

- L1 — Authorization: this is part 2 (`harden-git-naming-standard`) of the AIC-55 plan approved through card `card-573ac9de-pr-format-proposal` with `naming_hardening` set to enforce-all, `pr_format_tier` two-tier-light, `findings_display` omit-empty-keep-open, and Careful review for both parts. The user's original request included that branch and pull-request names must follow the project convention: "algunas cosas como el nombre que le ponías a las ramas o el nombre que le ponías a la pull request no encajan con lo definido en el proyecto". Part 1 (`adapt-git-pr-format`) is merged at `49589c7`.
- L2 — Pre-edit state: branch renamed from the Infinitary prefix to the project convention `feat/git-pr/harden-naming-standard`; working tree clean on `49589c7`; retirement check run on `odd/tasks` without deleting unrelated closed records.
- L3 — Implementation at commit `8f2ec47`: added shared naming rules in `scripts/pr_content/domain/naming.ts`; extended `GitReader`, `CollectLocalInventory` and `CheckLocalPublication` to refuse (`BRANCH_NAME_INVALID` / `COMMIT_SUBJECT_INVALID`) an invalid or detached current branch and invalid non-merge commit subjects while skipping merge commits; updated `git-branch-name` v1.3.0, `git-commit` v2.1.0, `git-pr` v6.1.0 and its references, and documented the ai-core scope catalog in `AGENTS.md`. Feature account: `odd/features/git-workflow.md` R1–R10 retained and R11–R14 added, all verified; `odd/features/pull-request-publication.md` R1–R13 re-read and still hold. Verification at `8f2ec47`: `pnpm --dir .agents/skills/git-pr test` passed 23 files / 127 tests in ten consecutive runs without retries; `pnpm verify:full` exited 0; `check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json` and both ODD validators exited 0; four controlled mutations (branch check, commit-subject check, date/deliver-pending rule and merge skipping) each failed their guarding tests before restoration; dependency manifests and `.opencode/` are unchanged.
- L4 — Close: 2026-12-20. Disposition: completed. All five specs S1–S5 are verified at commit `8f2ec47`; this closure record update is documentation-only. Delivery proceeds on branch `feat/git-pr/harden-naming-standard` through one pull request against `origin/main` after the Careful review and proof handoff complete, without merging.
- L5 — Review repairs at commit `c813676` (2026-12-20): independent Careful review AIC-60 auto-fix findings were addressed — the `git-commit` title example now uses a space-separated imperative summary (`add search filter`, not `added search filter`), the `_pr-publication-input.md` exit-1 refusal list now includes `BRANCH_NAME_INVALID` and `COMMIT_SUBJECT_INVALID`, trailing-period rejection tests use lowercase summaries in both unit test files, and branch/title boundary inputs state 60 and 72 independently of the production constants. Verification at `c813676`: `pnpm --dir .agents/skills/git-pr typecheck` and test suite passed 23 files / 127 tests; disabling the trailing-period guard in `CONVENTIONAL_TITLE_PATTERN` failed both guarding tests (`mutation-trailing-period.log`) before restoration; Markdown text checker exited 0.
