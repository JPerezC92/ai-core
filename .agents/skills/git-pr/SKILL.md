---
name: git-pr
description: Author one live JSON pull-request publication input, generate the canonical Markdown body, run in-memory local attribution checks, and verify persisted GitHub pull-request state. Use when opening a PR, drafting or updating its description, running pre-publication checks, verifying a published pull request, or getting a branch ready to merge.
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 6.1.0
  domain: git
---

## Ownership

- **Content and delivery-evidence owner (Cipher 🔓):** the agent that prepared the change owns the single living publication input (`<delivery>/pr-publication.json`) — title, why, what changed, before-and-after contrast, breaking changes, change risk, test-plan items and prose evidence, findings, open debt, follow-up actions, related issues and optional readiness verdict — and verifies the persisted readback. It never delegates evidence authorship and never runs a Git or GitHub command.
- **Git and GitHub executor (Herald 📯):** the sole executor of every Git and GitHub command, including `check-local` (which runs read-only Git commands), `gh pr create`, any later authorized `gh pr edit --body-file`, and live `gh pr view` captures. Herald never authors, approves, repairs or modifies delivery evidence.
- **The user** is the final reviewer of a published pull request and the only person authorized to merge it. No agent merges a pull request by any mechanism.
- **An independent review is optional.** When the user requested one, its findings and verdict join the publication input with their dispositions. When none was requested, the input carries no verdict and the body ends without a verdict line; nothing stands in for it.

**Work-specific preparation directory.** Each delivery supplies its own directory under a gitignored path (for example `output/<delivery>/`), never a bare shared `output/pr-publication.json` and never at the repository root. Every delivery holds at most one living JSON input (`<delivery>/pr-publication.json`) and one deterministically overwritten rendered body (`<delivery>/pr-body.md`, retained on disk for cross-platform Windows-safe `gh --body-file`). A re-run updates that delivery's own JSON in place and atomically overwrites its own `pr-body.md`; no `.receipt.json`, `snapshot.json`, `baseline.json` or `persisted-snapshot.json` file is written. Evidence required for future verification or acceptance stays in a durable source under `.agents/skills/odd-workflow/SKILL.md` `## Log evidence`.

**No prior-state comparison.** Rendering, checking and verifying depend only on the current `pr-publication.json` (plus live Git state for `check-local` and the live persisted capture for `verify`). No command compares against an earlier JSON input, body, snapshot or digest.

## CLI and runtime

One script owns every command: `.agents/skills/git-pr/scripts/pr_publication.ts`. It runs natively on Node.js `>=24.12.0` from TypeScript source with no build step and one runtime dependency, `zod`, resolved from this skill's own `node_modules`.

- `render --input <delivery>/pr-publication.json --output <delivery>/pr-body.md` — validates the schemaVersion 2 JSON input, checks the rendered Markdown against the canonical body format, atomically overwrites `<delivery>/pr-body.md` and prints `{"command":"render","headSha":"...","status":"prepared","title":"..."}` (omitting `headSha` when `review` is absent and adding `prNumber` when present). The JSON keeps `review.headSha`, `review.baseRef` and `finding.id` for mechanical integrity; the rendered Markdown shows people only human prose and never those identifiers.
- `check-local --input <delivery>/pr-publication.json --base <base-ref> [--body <delivery>/pr-body.md] [--policy <policy.json>]` — executed by Herald 📯; validates the JSON input, verifies optional `--body` byte-equality, confirms local `HEAD` matches `review.headSha` when `review` is present, validates the checked-out branch name (`BRANCH_NAME_INVALID` for a detached HEAD or a name outside the branch standard) and every non-merge commit subject in the base..HEAD range (`COMMIT_SUBJECT_INVALID` when a subject outside the conventional title standard appears; merge commits are skipped), verifies that every debt destination cited by a deferred finding or independent debt entry exists as a `DEBT-NNN` entry in the committed register file at `HEAD` (`DEBT_ENTRY_MISSING`), collects local Git commits and changed files (retaining deletions and skipping binary bodies while failing closed on malformed UTF-8 text), and scans title, rendered body, commits and changed files in memory against `references/_attribution-patterns.json` with zero snapshot files written.
- `verify --input <delivery>/pr-publication.json --persisted <capture.json|-> [--pr <number>] [--head <head-sha>] [--policy <policy.json>]` — executed by the writer; validates the JSON input, reads the authenticated persisted capture from stdin (`-`) or a UTF-8 file, confirms `OPEN` state, PR number, `headRefOid`, `baseRefName`, `title` matching the JSON and byte-identical `body`, and scans persisted `title` and `body` in memory for attribution.

Read `references/_pr-publication-input.md` in full before writing `pr-publication.json` or invoking the CLI: it owns the JSON schema, command flags, exit codes and UTF-8 capture writing rules. Read `references/_pr-evidence-format.md` for the canonical Markdown body presentation and the public-audience writing rules. `references/_attribution-patterns.json` is the bundled attribution policy.

## Naming

Write pull-request titles and bodies in standard English by default unless the destination project's `AGENTS.md` or equivalent project instructions declare another default language. Use one lowercase kebab-case scope token from the destination project's canonical scope catalog when it declares one, and never invent a synonym for a listed scope.

Titles follow Conventional Commits 1.0.0 `type(scope): summary` with an optional `!` before the colon, a lowercase imperative summary of what the change does, no trailing period and at most 72 characters; the body carries the why and context.

| Type       | Use when the dominant outcome is                                        | Do not use when                                                    |
| ---------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `build`    | Build system, build scripts, package manifests, lockfiles or toolchains | The change delivers a user capability or fixes behavior            |
| `chore`    | Maintenance or tooling outside source, tests, docs, build and CI        | A more specific type (`build`, `ci`, `docs`, `test`, `style`) fits |
| `ci`       | Continuous-integration workflows, runners or scripts                    | Application code or local build tooling changes                    |
| `docs`     | Documentation or instruction files only                                 | Any executable behavior changes                                    |
| `feat`     | A new user-visible feature or capability                                | It only corrects a defect or restructures existing behavior        |
| `fix`      | A bug fix, including an urgent production fix                           | It adds a capability or only refactors                             |
| `perf`     | A measurable performance improvement with unchanged behavior            | The speedup comes from a feature or a bug fix                      |
| `refactor` | Restructuring without behavior change                                   | Behavior changes or only formatting changes                        |
| `revert`   | Reverting a previous commit or pull request                             | It introduces new work                                             |
| `style`    | Formatting or whitespace only                                           | CSS or UI design, or any behavior change                           |
| `test`     | Adding or updating tests only                                           | Production code changes alongside tests                            |

**Type decision rubric:** choose the type of the dominant delivered outcome: a new capability is `feat` even with docs and tests; a defect correction is `fix` even with refactoring; behavior-preserving restructuring is `refactor`; pure test, documentation, formatting, build or CI work uses its own type; remaining maintenance is `chore`; reverting earlier work is `revert`.

Branch names follow `type/scope/description` with the same type and scope, lowercase kebab-case description, imperative wording, at most 60 characters, and no dots, calendar dates, `inf/` prefix or `deliver-pending-*` catch-all name. Commit titles use the same `type(scope): summary` rule as the pull-request title. `check-local` enforces the branch name and every non-merge commit subject mechanically.

## Sequence

Combine compatible authorized Herald operations and reuse unchanged authenticated scope and head identity under `.aicore/core/knowledge/pull-request-execution.md` → `## Applicability`, keeping fresh checks at mutation and acceptance boundaries.

1. **Establish scope and preflight.** Obtain the authenticated merge-base diff (`git diff "$BASE"...<head-sha>`), scoped commits (`git log "$BASE"...<head-sha> --oneline`) and one consolidated effective-ignore preflight for `<delivery>/pr-publication.json` and `<delivery>/pr-body.md` (plus any ephemeral capture path if used) from Herald 📯 under `.aicore/core/knowledge/pull-request-execution.md` → `## Pre-publication evidence handoff`. An unresolvable or wrong base, empty commit range ahead of base (point to `git-commit` if uncommitted changes exist), or failed/inconclusive ignore preflight stops preparation.
2. **Apply ODD classification.** Read `.aicore/core/knowledge/agent-workflow.md` → `### ODD protocol`, steps 4 and 5:
   - **Small work:** ground intent in the authorized request/assignment, scoped commits and reconciled diff; create no feature record.
   - **Non-small work:** identify the unique governing `odd/tasks/<YYYY-MM-DD>-<feature-name>.md` from task context and reconciled changed paths; read its `## Specs`, `## Tasks` and `## Log`. Missing or retroactive ODD documentation is a blocker.
3. **Author or update `<delivery>/pr-publication.json`.** Derive `title` (conventional `type(scope): summary`, optional `!` before `:` for breaking changes, at most 72 characters, lowercase after colon, no trailing period), `why` (one or two outcome-focused paragraphs), `whatChanged` (one to five result bullets), `beforeAfter` (`before` and `after`), `breakingChanges` (required exactly when the title carries `!` and when a public interface breaks), `risk` (optional overall change risk with `low`, `medium` or `high` and one summary line), `followUpActions` and `relatedIssues` when applicable, and `testPlan` (at least 2 concrete action + expected-result items whose evidence prose carries `label`, `method`, `result` and `executor`). When the branch's `type/scope` disagrees with the diff-derived title, keep the diff-derived title and report both values. For normal one-stage publication, populate verified `testPlan` statuses and `review` (`headSha`, `baseRef`, `findings` with human `summary`, `severity`, optional `level`, `status`, `evidence`, `resolution`, `debt`, optional `verdict`; omit `prNumber` before `gh pr create` or include it on a follow-up update). Never write Markdown into the JSON.
4. **Render the canonical body.** Run `node .agents/skills/git-pr/scripts/pr_publication.ts render --input <delivery>/pr-publication.json --output <delivery>/pr-body.md`. This is the authoritative rejection point for invalid input; an invalid JSON exits 1 and leaves any existing `pr-body.md` untouched.
5. **Run pre-publication local check (Herald 📯).** Run `node .agents/skills/git-pr/scripts/pr_publication.ts check-local --input <delivery>/pr-publication.json --base "$BASE" --body <delivery>/pr-body.md`. Any invalid current branch name (`BRANCH_NAME_INVALID`), invalid non-merge commit subject (`COMMIT_SUBJECT_INVALID`), attribution match, stale body, head mismatch, missing committed debt entry (`DEBT_ENTRY_MISSING`) or Git/UTF-8 failure blocks publication.
6. **Publish in one GitHub write (Herald 📯).** Check live freshness immediately before writing, then execute `gh pr create --base "$BASE_BRANCH" --head "$BRANCH" --title "<title>" --body-file <delivery>/pr-body.md` (or on a later authorized rework/review update, `gh pr edit <number> --body-file <delivery>/pr-body.md`). Establish the immutable head identity (`gh pr view <number> --json number,url,headRefName,headRefOid,baseRefName,state,title,body`) and return the authenticated persisted capture to the writer. Never blindly overwrite or automatically retry a failed write.
7. **Verify persistence and persisted attribution (writer).** Run `node .agents/skills/git-pr/scripts/pr_publication.ts verify --input <delivery>/pr-publication.json --persisted <file|-> --pr <number>` (omitting `--pr` when `review.prNumber` is already set). Any field divergence, byte mismatch or persisted attribution match blocks readiness.

## Stop conditions

- The branch has no commits ahead of `$BASE`, or `$BASE` is unresolvable or wrong.
- The effective-ignore preflight fails, is inconclusive, or paths changed without a fresh check.
- The publication JSON fails validation, `pr-body.md` is stale, or local `HEAD` differs from `review.headSha`.
- The current branch name fails the `type/scope/description` standard (`BRANCH_NAME_INVALID`), including a detached HEAD, or a non-merge commit subject in the base..HEAD range fails the conventional title standard (`COMMIT_SUBJECT_INVALID`).
- A deferred finding or independent debt entry cites a destination without a register path and `DEBT-NNN` identifier, or the cited entry is absent from the committed register file at `HEAD` (`DEBT_ENTRY_MISSING`).
- Pre-publication `check-local` or post-publication `verify` detects an attribution match.
- A capture is unauthenticated, the PR state is not `OPEN`, the head moved, or persisted `number`, `headRefOid`, `baseRefName`, `title` or `body` diverges.
- A checked test-plan item lacks matching verified evidence, or a readiness verdict conflicts with findings or test states.

## Rules

- Content authoring executes no Git or GitHub command; Herald 📯 runs every Git/GitHub command, including `check-local` and `gh`.
- Authoring writes are limited to the delivery's `<delivery>/pr-publication.json`, `<delivery>/pr-body.md`, an ephemeral UTF-8 capture file when stdin is not used, and their work-specific parent directory when absent. Never write at the repository root, never edit `.gitignore`, and never reuse a bare `output/pr-publication.json`.
- Never hand-author, hand-edit or reuse a generated Markdown body as an input.
- Write every authored field for a public audience that may never have used the project: plain sentences in standard English by default unless the destination project's `AGENTS.md` or equivalent project instructions declare another default language, no local machine or user paths, no account names, no internal task or spec keys, no CI run or job identifiers, no head SHAs, no raw file-path dumps, and no bare finding codes. The rendered body carries human section names and finding summaries; `headSha`, `baseRef` and `finding.id` stay only in the JSON for mechanical checks.
- A deferred finding or independent debt must cite its register destination as `<path/to/register.md> (DEBT-NNN)` so `check-local` can confirm the committed entry exists.
- Keep four readiness facts distinct in `review.verdict.basis`: an independent review's verdict and the exact candidate it judged, the current published head, author verification of any later fix, and current delivery readiness. Readiness never restates an independent `BLOCK` or `ADVISORY` as `PASS`.
- Never merge a pull request by any mechanism, including the GitHub API or browser automation.
