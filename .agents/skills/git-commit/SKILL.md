---
name: git-commit
description: Generate a conventional commit message in memory from git changes for direct commit execution. Use when the user wants to commit, write a commit message, prepare staged changes, or says "commit this", "make a commit", "what should my commit say", or "I'm ready to push".
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 2.1.0
  domain: git
---

## Steps

1. Inspect the repository context: working-tree status, staged and unstaged changes, recent commit subjects, and the current branch. When invoked outside Herald 📯 (Release Manager), obtain that Git evidence from Herald rather than running Git commands directly.
2. Choose the scope of the message. When staged changes exist, describe only those; otherwise describe every unstaged change. With neither, report that there is nothing to commit and stop — never invent a message.
3. Read the change content — the whole change set when it is small, the highest-signal files otherwise.
4. Read the destination project's `AGENTS.md` or equivalent project instructions for a canonical scope catalog and any default-language override. Follow the canonical format below; use recent history only to learn the project's scope vocabulary and body grouping, never to copy malformed legacy subjects, language or shape. A convention-compliant current branch supplies the default `type(scope)` prefix, but the changes are authoritative: when the branch type or scope contradicts them, use the derived prefix and report the mismatch.
5. Compose the commit message in memory — writing no `commit.txt` or draft file to disk — with zero AI attribution or bot co-author trailers.
6. Hand off. Return the commit message directly to Herald 📯 (Release Manager) to stage and execute `git commit -m "<subject>"` (adding `-m "<body>"` when a body is present) or `git commit -F -`. Never run a state-mutating Git command from this skill.

## Message format

Write the title and body in standard English by default. A destination project may declare a different default language in its `AGENTS.md` or equivalent project instructions; follow that declaration when present.

### Title

`type(scope): concise summary of at most 72 characters`

- **type**: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, or `test`.
- **scope**: one lowercase kebab-case token. Use a token from the destination project's canonical scope catalog declared in its `AGENTS.md` or equivalent project instructions when one exists; take it verbatim and never invent a synonym. Without a declared catalog, use the affected module, feature, layer, package, app side (`<app>-api`, `<app>-web`), or the shared concern behind a cross-cutting change (`deps`, `ci`, `repo`).
- Optional `!` immediately after `(scope)` for breaking changes (`type(scope)!: summary`).
- Imperative mood, lowercase after the colon, no trailing period or surrounding whitespace, at most 72 characters (aligned with `git-pr`).
- The title states **what** the change does as an imperative summary (`add search filter`, not `added search filter` or a reason-only phrase); put the **why** and context in the body. The diff shows the changed paths, not the reason.

**Type decision rubric:** choose the type of the dominant delivered outcome. A new capability is `feat` even when it also edits docs and tests; a defect correction is `fix` even when it also refactors; behavior-preserving restructuring is `refactor`; pure test, documentation, formatting, build or CI work uses its own type; maintenance or tooling with no other fitting type is `chore`; reverting earlier work is `revert`.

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

### Body

- **Multi-package workspace**: group bullets by package or app path, and include only packages that actually changed.
- **Single repo**: flat bullets.
- State what the change delivers and why it matters. Never make the changed-path list the body; the diff already enumerates them.
- When the work unit declares a rollback boundary, a bullet may name it: what can be reverted without unwinding unrelated work.
- Skip the body when the title alone is self-explanatory for a small, single-scope change.

### Breaking changes

Mark the title with `!` after the scope, and add a footer:

`BREAKING CHANGE: <what breaks> — migration: <path>`

## Rules

- Produce the commit message in memory only: write no `output/commit.txt`, no repository-root draft, and no `.gitignore` edit.
- Never include an AI-attribution footer or bot co-author trailer.
- Never stage, unstage, commit, push, or run any state-mutating Git command.
- Never invent a change summary when there is nothing to commit.
- Never copy malformed legacy subjects, language or body shape from history; the canonical format above wins over precedent.
- Keep the branch, commit title and pull-request title aligned on the same type and scope; report any mismatch the changes force.
