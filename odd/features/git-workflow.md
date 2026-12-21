# Git workflow

AICore's native Git and GitHub branch, commit and pull-request naming, worktree, session-continuity and post-merge cleanup workflow, executed by Herald 📯 (Release Manager) using verified base identity, native merge proof and fail-closed safety evaluation.

**Status:** achieved

## Requirements

- [x] R1 — Merged-branch cleanup is decided from verified PR identity and native Git evidence, with no custom cleanup validator, framework or script.
- [x] R2 — The merge proof is the PR's recorded merge commit being reachable from the verified base; file-content parity never substitutes for it.
- [x] R3 — Squash and rebase merges are handled explicitly, and the deletion method is chosen before any deletion attempt.
- [x] R4 — Herald 📯 (Release Manager) evaluates every Git and GitHub request independently and may refuse an incorrect, unsafe or unauthorized operation, including one instructed by Cipher 🔓 (Lead Orchestrator).
- [x] R5 — Branch creation uses an explicitly verified base rather than inheriting the current checkout.
- [x] R6 — Authorized PR work prepares its verified base and dedicated branch before implementation, preferring an available clean primary checkout and reserving isolation for genuine need with delivery dependencies accounted for.
- [x] R7 — Authorized redundant linked worktrees can be removed by Herald without force only after unique work and branch safeguards are accounted for; unsafe or failed removal preserves the worktree.
- [x] R8 — Authorized local redundant-reference cleanup preserves exact commit history through a retained reference, protects checked-out and protected branches, and never substitutes for PR merge proof; final non-ancestor history requires separate explicit authorization.
- [x] R9 — After a confirmed merge, eligible standing-authorized housekeeping returns the primary checkout to the current base and cleans up proven redundant worktrees and merged branches without repeating authorization.
- [x] R10 — The release executor's context is reconstructed only when a continuation cannot serve the next operation: related operations in one workstream continue an existing session while its context still serves them, a fresh session is used when that context is stale, unrelated, disproportionately expensive or insufficient, a compacted session is judged for context adequacy rather than discarded automatically, and a continuation grants no additional authority and never serves as an independent review's context.
- [x] R11 — Branch names follow `type/scope/description` with one of the 11 conventional types, a lowercase kebab-case scope and imperative lowercase kebab-case description, in standard English by default, at most 60 characters, with no dots, calendar dates, `inf/` prefix or `deliver-pending-*` catch-all names.
- [x] R12 — Commit titles and pull-request titles follow Conventional Commits 1.0.0 `type(scope): summary` with the same 11 types, lowercase kebab-case scopes, lowercase imperative summary, optional `!` breaking mark and at most 72 characters, while commit bodies carry context and breaking-change footers.
- [x] R13 — The three Git skills share one 11-type decision rubric and one explicit English-by-default rule, and each project declares its canonical scope catalog and any language override in its own `AGENTS.md`; this repository's catalog lists `core-sync`, `core`, `git-pr`, `git`, `odd`, `incident`, `mcp`, `skills`, `deps`, `ci` and `repo` without requiring destinations to reuse them.
- [x] R14 — Pre-publication local checking refuses an invalid current branch name (`BRANCH_NAME_INVALID`) and any invalid non-merge commit subject in the base..HEAD range (`COMMIT_SUBJECT_INVALID`), skips merge commits and accepts conforming names, with no added dependencies and no edits under `.opencode/`.
