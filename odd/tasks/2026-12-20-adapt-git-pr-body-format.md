# Adapt git-pr body format to human-readable two-tier layout

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-20
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-20
> **Objective:** Upgrade the distributed `git-pr` skill to schemaVersion 2 with a human-readable four-stage PR body, committed debt-register verification, breaking-title parity, optional handoff sections, cleaned Markdown escaping and public-audience writing rules, without touching `.opencode/`.
> **Branch:** feat/git-pr/adapt-pr-body-format
> **Delivery:** One feature branch and one pull request against `origin/main`, pushed over SSH and opened through the authenticated GitHub CLI without merging.
> **Runner:** `pnpm --dir .agents/skills/git-pr test`, `pnpm verify:full`, `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks`, `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features`, and `node .agents/skills/op-skill-creator/scripts/check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json`

## Specs

- S1 — The `git-pr` publication input is schemaVersion 2: conventional title with mandatory parity between its breaking `!` mark and `breakingChanges`, one or two unique `why` paragraphs, one to five unique `whatChanged` bullets, `beforeAfter` with `before`, `after` and optional `visualNote`, optional `risk` with low/medium/high level and summary, optional `followUpActions` and `Closes`/`Relates to` `relatedIssues`, at least two test items whose evidence prose carries `label`, `method`, `result` and `executor`, and findings carrying `summary`, `severity`, optional `level: low` only on `ADVISORY`, status, evidence, resolution and applicable decisions. Acceptance: render valid v2 inputs and refuse schemaVersion 1 and invalid combinations with `INPUT_INVALID`.
- S2 — The rendered Markdown follows the four-stage reading funnel — Why, What changed, Before and after; optional Breaking changes and Change risk; Test plan with checkboxes and folded `How it was checked` prose, humanized Review findings and Open debt; optional Action after merge, Related issues and verdict — and never prints `review.headSha`, `review.baseRef`, `review.prNumber`, a scope command, CI run or job identifiers, internal task or spec keys, bare `F#` codes or raw file-path dumps, while those integrity fields remain in the JSON. Acceptance: render a complete publication through the assembled CLI and observe the canonical sections, human labels and absence of opaque identifiers.
- S3 — Review findings follow `omit-empty-keep-open`: zero findings omit the section entirely, and at least one finding renders the open humanized table mapping `BLOCK` to Critical, `ADVISORY` to Moderate or Low, and statuses to Resolved, Open, In progress, Deferred and Not a defect; Open debt renders immediately after every deferred finding or independent debt entry in plain language. Acceptance: render publications with zero, one and five findings and observe the exact count line, table and open-debt bullets.
- S4 — `check-local` verifies every debt destination cited by a deferred finding or independent debt entry against the committed register file at `HEAD`. Acceptance: run the assembled CLI against a disposable repository lacking the file, lacking the `DEBT-NNN` entry, and containing the committed entry, observing `DEBT_ENTRY_MISSING` exit 1 for the first two and clean exit 0 for the third.
- S5 — Markdown escaping keeps HTML, Markdown control characters and table pipes safe while leaving dots and parentheses readable in prose, and the documentation states public-audience writing rules for every authored field. Acceptance: render prose with tags, metacharacters, dots, parentheses and pipes and observe the escaped output; read the writing rules in `SKILL.md` and `_pr-evidence-format.md`.
- S6 — Documentation and boundaries stay aligned: `git-pr` is v6.0.0, `_pr-publication-input.md` and `_pr-evidence-format.md` describe the v2 schema and body, `.aicore/core/knowledge/release.md` line 15 names the new sections, `odd/features/pull-request-publication.md` R1–R13 still hold, `.opencode/` is untouched, the governing ODD record is closed before publication, and the repository gates pass. Acceptance: run the git-pr tests, `pnpm verify:full`, both ODD validators and the Markdown text checker, and inspect the `.opencode/` diff as empty.

## Tasks

- T1 | S1, S2, S3, S5 | inline (schema, validation, renderer, escaping and tests form one coherent format evolution) — Cipher 🔓 (Lead Orchestrator) | done | commit: cf6210f
- T2 | S4 | inline (committed debt-register verification spans the destination rule, Git read-if-present port, check-local operation and e2e fixture) — Cipher 🔓 (Lead Orchestrator) | done | commit: cf6210f
- T3 | S6 | inline (skill documentation, release.md line 15 and this closure record form one documentation outcome) — Cipher 🔓 (Lead Orchestrator) | done | commit: cf6210f

## Obligation accounting

The previous `git-pr` v5.0.0 body obligations are retained, translated or retired as follows under the approved AIC-55 `adapt-git-pr-format` plan:

| Previous obligation | Disposition | New owner and rationale |
| --- | --- | --- |
| `## Summary` of 1–3 bullets | Translated | `## Why` (1–2 paragraphs) and `## What changed` (1–5 outcome bullets) split the need from the delivered change for a public reader. |
| `## Breaking changes` after Summary | Retained | Same section before the test plan, now paired mechanically with the title `!` mark. |
| `## Findings / blockers` table with `F#`, `BLOCK`/`ADVISORY` and raw statuses | Translated | `## Review findings` keeps one row per finding with stable sequential IDs in JSON, mapping severities to Critical/Moderate/Low and statuses to human outcome labels; omitted only when zero findings exist. |
| `## Test plan` checkboxes | Retained | Same `- [x]`/`- [ ]` items, now paired with plain-language prose evidence. |
| `## Test evidence` with head SHA, base, PR number, scope command and 4-column table | Retired | Replaced by the folded `How it was checked` block inside `## Test plan`: human `label`, `method` and `result` bullets. Integrity fields stay in the JSON for `check-local` and `verify`. |
| `## Open debt` listing `F#` and destination text | Translated | `## Open debt` states what was deferred, its register destination and authoring actor/date; `check-local` now confirms the cited `DEBT-NNN` entry exists in committed `HEAD`. |
| Verdict line `[PASS]`/`[ADVISORY]`/`[BLOCK]` | Retained | Same optional closing line, and `[BLOCK]` still refuses rendering. |
| JSON strictness, sequential IDs, deferral/acceptance decisions, verdict readiness, attribution scan, byte-exact verify, single live JSON | Retained | All rules kept in `validation.ts`, `check_local_publication.ts` and `verify_persisted_publication.ts`; schema rises to v2 with breaking-title parity and verifiable debt destinations. |
| Free-text Markdown escaping of dots and parentheses | Retired | `escapeMarkdownText` keeps HTML, Markdown control and pipe escaping and a leading `#` guard, without escaping ordinary punctuation. |
| Internal identifiers in the rendered body | Retired | `headSha`, `baseRef`, `prNumber` and `finding.id` stay in JSON only; public-audience rules forbid opaque keys, CI identifiers and raw path dumps. |

## Log

- L1 — Authorization and user intent (2026-12-20): This is part 1 (`adapt-git-pr-format`) of the AIC-55 plan approved by the user with selections: `pr_format_tier` two-tier-light, `findings_display` omit-empty-keep-open, `extra_improvements` debt-register-check, breaking-title-parity and links-and-post-merge, and Careful review for part 1. `naming_hardening` belongs to the separate part 2 (`harden-git-naming-standard`) and is out of scope here. The user's original request (Spanish, verbatim):

````text
Necesito que en el proyecto de AI-Core Hagamos una mejora en la pull request que se publica en GitHub. Anteriormente tú estabas usando tu formato propio, pero actualmente, debido a que el proyecto tiene su propio formato, se está usando el del proyecto. Me gustó el formato que tú estabas usando independientemente, pero necesito que este se acople al proyecto de Core. Si bien el formato que tú estabas usando sí me agrada, algunas cosas como el nombre que le ponías a las ramas o el nombre que le ponías a la pull request no encajan con lo definido en el proyecto. Y esas partes sí quiero que se mantengan como las hace el proyecto. Necesito que lo analices y me presentes una propuesta de cómo podríamos mejorar las pull requests que se publican por favor
````

- L2 — Pre-edit baseline and environment at `origin/main` (`770e920`): confirmed SSH remote, authenticated GitHub CLI, clean worktree, `pnpm --dir .agents/skills/git-pr test` passing 21 files / 99 tests, and a local branch renamed from the Infinitary prefix to the project convention `feat/git-pr/adapt-pr-body-format`.
- L3 — Implementation at commit `cf6210f`: migrated `git-pr` to schemaVersion 2 (`records.ts`, new `debt.ts`, `validation.ts`, `publication_record.ts`, `body_format.ts`, `check_local_publication.ts`, `collect_local_inventory.ts`, `ports.ts`, `git_reader.ts`), implemented the four-stage body, humanized findings and debt, cleaned `escapeMarkdownText`, added committed debt-register verification (`DEBT_ENTRY_MISSING`), breaking-title parity and optional handoff sections, updated `SKILL.md` (v6.0.0), both references and `.aicore/core/knowledge/release.md` line 15. Verification: `pnpm --dir .agents/skills/git-pr test` passed 21 files / 115 tests; `pnpm --dir .agents/skills/git-pr typecheck`, `pnpm lint`, `pnpm typecheck` and `check_markdown_text.ts --policy .aicore/core/knowledge/unicode-policy.json` exited 0; `.opencode/` diff is empty.
- L4 — Mutation and repeat checks at commit `cf6210f`: five controlled breaks each turned guarded tests red before restoration — breaking-title parity removed (1 failure in `publication-authored-content.test.ts`), evidence label/method guard removed (1 failure in `publication-item-states.test.ts`), debt register identifier check disabled (2 failures across `check-local-publication.test.ts` and `pr-publication-cli.test.ts`), finding summary replaced by bare ID (2 failures in `render-publication.test.ts`), and old dot-escaping restored (5 failures in `render-publication.test.ts`). Files restored with a clean `git status`. `odd/features/pull-request-publication.md` R1–R13 were re-read against the change: one JSON input, single validator, deterministic rendering, in-memory attribution, persisted verification, distinct owners and unified `git-pr` all still hold, so no feature-file edit was required.
- L5 — Close: 2026-12-20. Disposition: completed. All six specs S1–S6 are verified at commit `cf6210f` with zero open findings and no independent review recorded yet in this task record. Delivery proceeds on branch `feat/git-pr/adapt-pr-body-format` through one pull request against `origin/main` after the Careful review and proof handoff complete, without merging.
