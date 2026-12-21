---
name: git-branch-name
description: Suggest a git branch name in type/scope/description format based on task context or current changes. Use when the user wants to create a branch, asks "what should I call this branch", says "I'm starting work on X", or is about to begin a feature, fix, or refactor — even if they don't explicitly say "branch name".
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 1.3.0
  domain: git
---

## Steps

1. Start from the authorized task context (user request, governing ODD task record, or objective) and inspect repository state: working-tree status, recent commit subjects, branch list, current branch, and workspace markers.
2. When uncommitted or branch-local changes already exist, read the change content — the whole change set when small, the highest-signal files otherwise — and treat actual changes as authoritative over an older branch name or informal wording. When the working tree is clean (pre-implementation), derive the name directly from the task context without treating an empty diff as a blocker.
3. Detect a multi-package workspace from the project's own workspace markers before choosing the scope level.
4. Read the destination project's `AGENTS.md` or equivalent project instructions for a declared scope catalog and any default-language override. Without a declared override, write the name in standard English. Derive the type and scope from the authoritative source (actual changes when present, otherwise task context). A current branch name that already follows the convention is evidence of intent, not authority: when the two disagree, the authoritative source wins.
5. Compose `type/scope/description` using the conventions below and check the result against the format rule.
6. Report the suggested name followed by one line explaining the choice.

If neither task context nor changes exist, derive the name from in-progress work — the current branch and recent history — or ask the requester what work is starting. If the current branch is already a conventional feature branch, say whether it still matches; if it is the default branch, say a feature branch is required before committing.

## Format

`type/scope/description`

Every branch name must match:

`^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)/[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*$`

The complete name is at most **60 characters**.

### Language

Write the branch name in standard English by default. A destination project may declare a different default language in its `AGENTS.md` or equivalent project instructions; follow that declaration when present, and otherwise never switch language because recent history or task notes use another one. Never use the `inf/` prefix or another harness prefix the project does not define.

### Type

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

**Type decision rubric:** choose the type of the dominant delivered outcome. A new capability is `feat` even when it also edits docs and tests; a defect correction is `fix` even when it also refactors; behavior-preserving restructuring is `refactor`; pure test, documentation, formatting, build or CI work uses its own type; maintenance or tooling with no other fitting type is `chore`; reverting earlier work is `revert`.

### Scope

Use one lowercase kebab-case token from the destination project's canonical scope catalog when its `AGENTS.md` or equivalent project instructions declare one. Take a scope from that catalog verbatim; never invent a synonym for a listed scope.

When the project declares no catalog:

- **Single repo**: the affected module, feature, or layer, such as `auth`, `api`, `ui`, or `config`.
- **Shared core or package**: its package name, such as `core` or `ui-kit`.
- **Independent app**: its app name, such as `cli`.
- **Backend-only product app**: `<app>-api`, such as `billing-api`.
- **Frontend-only product app**: `<app>-web`, such as `billing-web`.
- **App with both sides**: `<app>-api` or `<app>-web` when one side changes; `<app>` only when one change genuinely spans both.
- **Cross-cutting work**: the shared concern that caused it, such as `deps`, `ci`, or `repo` — never a list of affected apps.

The scope maps directly to the commit scope and pull-request title, so `feat/billing-api/add-endpoint` becomes `feat(billing-api): add endpoint`.

### Description

- Lowercase words separated by hyphens, in standard English.
- Imperative mood: `add-search-filter`, not `added-search-filter` or a noun phrase.
- At most four or five words; the complete branch name must stay within 60 characters.
- Name the concrete change, not a work queue or date: no dots, no calendar dates, and no catch-all `deliver-pending-*` name.

## Rules

- Suggest only. Do not create the branch, and do not stage, commit, push, or run any state-mutating Git command.
- Do not print a branch-creation command; the name is the deliverable.
- `hotfix` is not a type. Urgent production fixes use `fix`, and urgency belongs to the release process.
- Never propose a name that fails the format rule, exceeds 60 characters, contains a dot or calendar date, carries an `inf/` prefix, or is a `deliver-pending-*` catch-all; choose a concrete type, scope and imperative description instead.
