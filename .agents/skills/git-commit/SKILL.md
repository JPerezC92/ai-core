---
name: git-commit
description: Generate a conventional commit message in memory from git changes for direct commit execution. Use when the user wants to commit, write a commit message, prepare staged changes, or says "commit this", "make a commit", "what should my commit say", or "I'm ready to push".
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 2.0.0
  domain: git
---

## Steps

1. Inspect the repository context: working-tree status, staged and unstaged changes, recent commit subjects, and the current branch. When invoked outside Herald 📯 (Release Manager), obtain that Git evidence from Herald rather than running Git commands directly.
2. Choose the scope of the message. When staged changes exist, describe only those; otherwise describe every unstaged change. With neither, report that there is nothing to commit and stop — never invent a message.
3. Read the change content — the whole change set when it is small, the highest-signal files otherwise.
4. Match the style already in the history, including title shape, body grouping, and language. A convention-compliant current branch supplies the default `type(scope)` prefix, but the changes are authoritative: when the branch type or scope contradicts them, use the derived prefix and report the mismatch.
5. Compose the commit message in memory — writing no `commit.txt` or draft file to disk — with zero AI attribution or bot co-author trailers.
6. Hand off. Return the commit message directly to Herald 📯 (Release Manager) to stage and execute `git commit -m "<subject>"` (adding `-m "<body>"` when a body is present) or `git commit -F -`. Never run a state-mutating Git command from this skill.

## Message format

### Title

`type(scope): concise summary of at most 72 characters`

- **type**: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, or `test`. `style` means formatting, not CSS or UI design.
- **scope**: one lowercase kebab-case token — the affected module, feature, layer, package, app side (`<app>-api`, `<app>-web`), or the shared concern behind a cross-cutting change (`deps`, `ci`, `repo`).
- Optional `!` immediately after `(scope)` for breaking changes (`type(scope)!: summary`).
- Imperative mood, lowercase after the colon, no trailing period, at most 72 characters (aligned with `git-pr`).
- The title carries the why; the diff already shows the what.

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
