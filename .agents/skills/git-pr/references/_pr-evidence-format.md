# PR evidence format

> Canonical body format for every pull request: summary, optional breaking changes, test plan, findings, test evidence, open debt and optional closing verdict. The body is generated from `<delivery>/pr-publication.json` by `git-pr`; no agent authors or edits it by hand. The presentation never varies per PR.

This file describes what the generated body looks like. The authoritative input schema and CLI command contracts live in `.agents/skills/git-pr/references/_pr-publication-input.md`; the renderer produces the shape below from the validated input.

The generated body carries no title wrapper: the title lives in `pr-publication.json` and is printed by `render`. The publication JSON is the authoritative preparation source; `pr-body.md` is its rendered artifact. Published evidence belongs only in the PR body, never comments, reviews or competing documents. Attribution scanning and persistence verification run in memory through `.agents/skills/git-pr/SKILL.md` without snapshot or receipt files.

## Assembly order

1. `## Summary` — why the change exists.
2. `## Breaking changes` — only when the skill's breaking-change trigger applies, before the test plan.
3. `## Test plan` — what is checked, as checkboxes.
4. `## Findings / blockers` — review dispositions.
5. `## Test evidence` — present when `review` is recorded and at least one item is checked.
6. `## Open debt` — only when an authorized follow-up or deferred finding exists.
7. Verdict line — optional, last line of the body when `review.verdict` is recorded.

Each fact appears once. Summary explains why; Test plan states what is checked; Findings records dispositions; Test evidence records observations; Open debt records authorized follow-ups; the optional verdict states release readiness. Never restate a table in prose.

## Draft body without review

When `review` is absent and every test item is `PENDING`, the renderer emits:

```markdown
## Summary

- what changed and why

## Test plan

- [ ] action and observable expected result
- [ ] edge case or regression and its expected result

## Findings / blockers

No review findings yet.
```

`No review findings yet.` is literal. It means no review record has been recorded yet; it is not a finding and not a verdict. Summary keeps one to three one-line bullets; the test plan keeps at least two executable items.

## Findings / blockers

When `review` is present, replace the placeholder with the mandatory table, or with the literal `No findings.` when `review.findings` is empty.

| ID  | Severity | Status | Evidence                         | Owner / resolution  |
| --- | -------- | ------ | -------------------------------- | ------------------- |
| F1  | `BLOCK`  | `OPEN` | path:line — short literal result | owner — next action |

Rules:

- One row per finding. IDs are `F1`, `F2`, … in discovery order; stable across rounds; never renumbered or reused.
- Severity is `BLOCK` or `ADVISORY`; fixed at review and never changed with status. An INFO observation is not a finding: no row and no gate effect.
- Status is `OPEN`, `IN PROGRESS`, `FIXED`, `DEFERRED`, or `REJECTED`. No other status exists; `IGNORE` is never a disposition.
- `OPEN`, `IN PROGRESS`, and `DEFERRED` are open. Any open row prevents `[PASS]`, regardless of severity.
- `OPEN` and `IN PROGRESS` name the owner and the next concrete action; no finding row is ownerless.
- `FIXED` names the remediation and verified fix evidence, not only the original finding location. Fixed rows stay visible; never delete, hide, collapse, or downgrade a row.
- `DEFERRED` requires explicit user authority and names its destination in Owner / resolution; the same finding is listed under Open debt.
- `REJECTED` means not a defect and requires a mechanically decidable refutation; a judgment-dependent false finding goes to the user, not `REJECTED`. Keep the short literal refutation result in Evidence.
- A finding persists across rounds until `FIXED` or `REJECTED`. A new finding invalidates a prior `[PASS]`.
- Evidence is concise: `path:line`, a short literal result, or a named evidence artifact. No dumps, logs, or multi-paragraph cells.

When `review.findings` is empty:

```markdown
## Findings / blockers

No findings.
```

## Test plan

- Use `- [ ]` checkboxes (`- [x]` when `status` is `PASSED`); prose test plans are forbidden.
- Keep at least two concrete, executable items. The section is mandatory and never empty; an empty test plan blocks the PR.
- Each item names the exact action and its observable expected result.
- Keep `- [ ]` until the matching evidence row and `PASSED` status are joined together in `pr-publication.json` at the current head and `pr-body.md` is rendered from it.
- A checked item's text is its evidence key. Never reword a checked item without re-verifying its evidence.

## Test evidence

Present at the current immutable head whenever `review` is present and at least one item is `PASSED`.

Header, in this order (`- PR: #<number>` is emitted only when `review.prNumber` is present):

```markdown
## Test evidence

- PR: `#<number>`
- Immutable head SHA: `<headRefOid>`
- Base: `<base-ref>`
- Scope command: `git diff "<base-ref>"...<head-sha>`
```

Before `gh pr create`, `review.prNumber` is omitted so the header begins directly with `- Immutable head SHA: <headRefOid>`.

Then the mandatory table:

| Test-plan item      | Literal action/input                                 | Observed result              | Executor               |
| ------------------- | ---------------------------------------------------- | ---------------------------- | ---------------------- |
| exact checkbox text | exact executed command, or exact manual action/input | verdict-only observed result | actual person or agent |

Rules:

- The header block is part of every row's evidence: each row applies to that immutable head, base, scope command, and (when set) PR number. Never repeat those values per row, and never accept a row without that binding.
- Every checked item has exactly one row. No checked item lacks a row, and no item has two rows. Re-running an item at the same head updates its one row.
- Copy the test-plan item verbatim. Never paraphrase or renumber it.
- Literal action/input is the exact command that ran (including consumed inputs) or the exact manual action/input. Never invent a command for a manual check.
- Observed result is the human-readable verdict only: pass/fail summary line and exit code where relevant. Never progress bars, per-test dots, stack traces, raw dumps, or source bodies.
- Executor is the actual person or agent that performed the check, never the body writer by default. CI records its workflow or run identifier.
- Record literal values: the base ref renders with its remote prefix as `origin/<baseRef>`, so `baseRef` of `main` publishes `git diff "origin/main"...<head>`. Never write the `$BASE` token.
- One current head only. Authenticate the latest head and exact diff, update `review.headSha`, and reclassify every required item's evidence before rendering. Reuse task-time evidence across commits only when tested inputs, dependencies, configuration and environment are unchanged or have an explicit proven equivalent-input mapping; unknown equivalence fails closed. For reused evidence, preserve the original literal command/action, original verdict/exit status, original executor and run identity, plus a concise applicability proof in Literal action/input.
- Every publication or body update requires both the pre-publication in-memory `check-local` attribution scan and the post-publication `verify` persistence and persisted-attribution check under `.agents/skills/git-pr/SKILL.md`; neither replaces the other.
- A checked item's row records a passing verdict. A failed or unresolved check stays `- [ ]` and is recorded as a finding; it never appears as a passing row.
- Only author-evidenced `NOT_APPLICABLE` with a valid decision excludes a required item. `manual` or `optional` alone never omits, ticks, or satisfies an item.

## Open debt

Only when a finding is `DEFERRED` or an authorized follow-up exists.

```markdown
## Open debt

- F2 — destination register entry, authorized by user on date
```

Every entry names its destination and authorizing decision. Open debt never replaces or hides a finding row. Omit the section when there is none; never write `None.`

## Verdict

The completed body ends with one line only when `review.verdict` is recorded:

```text
[PASS] — one-sentence basis
```

The same `[<VERDICT>] — basis` shape applies to all three tokens; an `[ADVISORY]` line also names the accepting actor and date.

**The verdict line is optional.** A delivery with no requested independent review carries no verdict and ends without this line — that is valid, not a missing field.

- `[PASS]` — zero open findings (`No findings.`, or every finding is `FIXED` or `REJECTED`), every non-N/A test item is `PASSED` with evidence, and no applicable guarantee remains unestablished.
- `[ADVISORY]` — every unresolved finding is `ADVISORY` with documented user acceptance named in the basis, and every applicable guarantee is established.
- `[BLOCK]` — refuses rendering: any open `BLOCK` finding, unestablished guarantee, missing/stale evidence, unchecked required item, or unaccepted advisory finding.

Rules:

- Record a verdict only after any required user acceptance is documented.
- Its basis states the evidence it rests on and whether an independent review ran. Self-review is described as self-review, never independent verification.
- **An absent verdict never permits readiness.** Readiness rests on required checks, test-plan states and finding rows.
- Any new finding, changed head, or changed evidence invalidates a prior `[PASS]`; re-establish the body at the current head.

## Readability

- Keep every cell to one short phrase or literal; never a paragraph or nested list.
- Use inline code for commands, paths, SHAs, and status tokens.
- Escape a literal pipe in a cell as `\|`.
- Keep the mandated columns and order; do not add columns or HTML layout.
- Put detail in a named local audit artifact and cite it by path; never paste it into the body.
