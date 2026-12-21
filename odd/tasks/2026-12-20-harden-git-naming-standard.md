# Harden git naming standard

> **Status:** active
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

- T1 | S1, S2, S3 | inline (skill guidance, references and AGENTS.md catalog form one documentation outcome) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending
- T2 | S4, S5 | inline (pure naming rules, GitReader port, check-local enforcement and unit/integration/e2e tests form one coherent validation change) — Cipher 🔓 (Lead Orchestrator) | open | commit: pending

## Log

- L1 — Authorization: this is part 2 (`harden-git-naming-standard`) of the AIC-55 plan approved through card `card-573ac9de-pr-format-proposal` with `naming_hardening` set to enforce-all, `pr_format_tier` two-tier-light, `findings_display` omit-empty-keep-open, and Careful review for both parts. The user's original request included that branch and pull-request names must follow the project convention: "algunas cosas como el nombre que le ponías a las ramas o el nombre que le ponías a la pull request no encajan con lo definido en el proyecto". Part 1 (`adapt-git-pr-format`) is merged at `49589c7`.
- L2 — Pre-edit state: branch renamed from the Infinitary prefix to the project convention `feat/git-pr/harden-naming-standard`; working tree clean on `49589c7`; retirement check run on `odd/tasks` without deleting unrelated closed records.
