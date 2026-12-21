# PR evidence format

> Canonical body format for every pull request: a two-tier, human-readable body ordered as a four-stage reading funnel — context and change, impact and risk, verification and quality, and merge handoff. The body is generated from `<delivery>/pr-publication.json` (schemaVersion 2) by `git-pr`; no agent authors or edits it by hand. The presentation never varies per PR.

This file describes what the generated body looks like. The authoritative input schema and CLI command contracts live in `.agents/skills/git-pr/references/_pr-publication-input.md`; the renderer produces the shape below from the validated input.

The generated body carries no title wrapper: the title lives in `pr-publication.json` and is printed by `render`. The publication JSON is the authoritative preparation source; `pr-body.md` is its rendered artifact. Published evidence belongs only in the PR body, never comments, reviews or competing documents. Attribution scanning, committed debt-register verification and persistence verification run in memory through `.agents/skills/git-pr/SKILL.md` without snapshot or receipt files.

## Reading funnel and assembly order

1. **Context and change**
   - `## Why` — one or two short paragraphs stating the problem or need.
   - `## What changed` — one to five outcome bullets.
   - `## Before and after` — one `**Before:**` line and one `**After:**` line.
2. **Impact and risk**
   - `## Breaking changes` — only when a public interface breaks; required together with the title's `!` mark.
   - `## Change risk` — optional overall merge risk of the whole pull request: a bold `Low`, `Medium` or `High` label and one summary line. It is separate from individual review findings.
3. **Verification and quality**
   - `## Test plan` — plain-language `- [ ]` checkboxes (`- [x]` for `PASSED`) followed, when at least one item is `PASSED`, by a folded `<details>` block whose summary reads `How it was checked (N checks passed)` and whose bullets state what was checked, how and the observed result in plain prose.
   - `## Review findings` — omitted when there are zero findings; otherwise a count line and the humanized findings table, followed immediately by `## Open debt` when debt exists.
   - `## Open debt` — only when a finding is `DEFERRED` or an authorized follow-up exists.
4. **Merge handoff**
   - `## Action after merge` — optional manual steps that run after merge.
   - `## Related issues` — optional `Closes #N` or `Relates to #N` bullet entries.
   - Verdict line — optional, last line of the body when `review.verdict` is recorded.

`## Why`, `## What changed`, `## Before and after` and `## Test plan` are mandatory. Every other section is omitted when it has nothing to say; never write `None.` or an empty block. Each fact appears once and never restates another section.

The body never prints `review.headSha`, `review.baseRef`, `review.prNumber`, a scope command, CI run or job identifiers, internal task or spec keys, bare finding codes such as `F1`, or raw file-path dumps. Those stay in the JSON or in the diff; the body speaks to a reader who has not used the project.

## Draft body without review

When `review` is absent and every test item is `PENDING`, the renderer emits:

```markdown
## Why

The problem or need this change addresses.

## What changed

- The outcome this change delivers.

## Before and after

**Before:** the observable state before this change.

**After:** the observable state after this change.

## Test plan

- [ ] action and observable expected result
- [ ] edge case or regression and its expected result
```

Because zero findings are recorded, `## Review findings` is omitted; no folded check block is rendered while no item is `PASSED`.

## Test plan and How it was checked

- Use `- [ ]` checkboxes (`- [x]` when `status` is `PASSED`); prose test plans are forbidden.
- Keep at least two concrete, executable items. The section is mandatory and never empty; an empty test plan blocks the PR.
- Each item names the exact action and its observable expected result in plain language.
- Keep `- [ ]` until the matching prose evidence and `PASSED` status are joined together in `pr-publication.json` at the current head and `pr-body.md` is rendered from it.
- A checked item's text is its evidence key. Never reword a checked item without re-verifying its evidence.

When at least one item is `PASSED`, the renderer appends one folded block inside the test-plan section:

```markdown
<details>
<summary>How it was checked (2 checks passed)</summary>

- **Development-only install:** ran CLI init and check in disposable folders — 192 files delivered, zero references to unselected units found.
- **Repository verification gate:** ran formatting, lint, typechecks, tests and validators — every gate passed.

</details>
```

Rules for the folded block:

- One bullet per `PASSED` item, in test-plan order, built from its `evidence`: `label` (what was checked), `method` (how it was checked) and `result` (observed outcome). `executor` stays in the JSON for audit.
- Plain prose only. Never include commands copied as raw dumps, stack traces, per-test dots, progress bars, raw file-path lists, head SHAs, CI run or job identifiers, or internal keys.
- A `FAILED` or `PENDING` item stays unchecked and contributes no bullet. Only author-evidenced `NOT_APPLICABLE` with a valid decision excludes a required item; `manual` or `optional` alone never omits, ticks or satisfies an item.
- One current head only. Authenticate the latest head and exact diff, update `review.headSha`, and reclassify every required item's evidence before rendering. Reuse task-time evidence across commits only when tested inputs, dependencies, configuration and environment are unchanged or have an explicit proven equivalent-input mapping; unknown equivalence fails closed.
- Every publication or body update requires both the pre-publication in-memory `check-local` attribution scan and the post-publication `verify` persistence and persisted-attribution check under `.agents/skills/git-pr/SKILL.md`; neither replaces the other.

## Review findings

Rendered only when at least one finding is recorded. A zero-finding review omits the section entirely.

```markdown
## Review findings

2 issues recorded in review: **1 resolved**, **1 deferred to technical debt**.

| Issue | Severity | Status | Outcome |
| --- | --- | --- | --- |
| Shared rules still pointed to optional catalogs | Critical | Resolved | Moved references into the shared unit and added a guard. |
| Legacy destination inventories need a manual unit field | Moderate | Deferred | Recorded in docs/debt.md (DEBT-066). |
```

Rules:

- One row per finding, in discovery order. Identifiers `F1`, `F2`, … stay in the JSON; the row shows the human `summary` in Issue and `resolution` in Outcome, never a bare finding code.
- Severity labels: `BLOCK` renders `Critical`; `ADVISORY` renders `Moderate`, or `Low` when the finding carries `level: "low"`. A `BLOCK` finding is never eligible for `level` or `acceptance`.
- Status labels: `OPEN` renders `Open`, `IN PROGRESS` renders `In progress`, `FIXED` renders `Resolved`, `DEFERRED` renders `Deferred`, `REJECTED` renders `Not a defect`. No other status exists; `IGNORE` is never a disposition.
- The count line lists only non-zero groups in the order open, in progress, resolved, deferred to technical debt, not a defect, and appends `(N critical open)` when a blocking finding is not resolved or not a defect.
- `OPEN` and `IN PROGRESS` name the owner and the next concrete action in Outcome; no finding row is ownerless.
- `FIXED` names the remediation and verified fix evidence, not only the original location. Fixed rows stay visible; never delete, hide, collapse or downgrade a row.
- `DEFERRED` requires explicit user authority; its destination names the register path and `DEBT-NNN` identifier, and the same finding appears under Open debt.
- `REJECTED` means not a defect and requires a mechanically decidable refutation. Keep the short literal refutation result in the JSON `evidence`; a judgment-dependent false finding goes to the user, not `REJECTED`.
- A finding persists across rounds until `FIXED` or `REJECTED`. A new finding invalidates a prior `[PASS]`.
- Keep every cell to one short phrase or sentence; escape a literal pipe as `\|`; never paste logs, raw dumps or multi-paragraph cells.

## Open debt

Rendered immediately after Review findings, only when a finding is `DEFERRED` or an authorized follow-up exists.

```markdown
## Open debt

- Migrate legacy v1 destination inventories automatically — tracked in docs/debt.md (DEBT-066), authorized by the project owner on 2026-12-15.
```

Every entry states what was deferred, its register destination and the authorizing actor and date in plain language, without a bare finding code. Open debt never replaces or hides a finding row. Omit the section when there is none; never write `None.`

`check-local` reads each cited register file from committed `HEAD` and refuses publication with `DEBT_ENTRY_MISSING` when the file or a declaration of the cited `DEBT-NNN` entry is absent; the register's next-ID allocation counter and prose mentions do not count, so a deferred finding cannot point at a register entry that was never committed.

## Action after merge

Optional. Rendered from `followUpActions` as one bullet per manual action a person must run after the pull request merges. Omit when empty.

## Related issues

Optional. Rendered from `relatedIssues` as bullet entries shaped `Closes #N` or `Relates to #N`. Omit when empty.

## Verdict

The completed body ends with one line only when `review.verdict` is recorded:

```text
[PASS] — one-sentence basis
```

The same `[<VERDICT>] — basis` shape applies to all three tokens; an `[ADVISORY]` line also names the accepting actor and date.

**The verdict line is optional.** A delivery with no requested independent review carries no verdict and ends without this line — that is valid, not a missing field.

- `[PASS]` — zero open findings (every finding is `FIXED` or `REJECTED` or none exist), every non-N/A test item is `PASSED` with evidence, and no applicable guarantee remains unestablished.
- `[ADVISORY]` — every unresolved finding is `ADVISORY` with documented user acceptance named in the basis, and every applicable guarantee is established.
- `[BLOCK]` — refuses rendering: any open `BLOCK` finding, unestablished guarantee, missing/stale evidence, unchecked required item, or unaccepted advisory finding.

Rules:

- Record a verdict only after any required user acceptance is documented.
- Its basis states the evidence it rests on and whether an independent review ran. Self-review is described as self-review, never independent verification.
- **An absent verdict never permits readiness.** Readiness rests on required checks, test-plan states and finding rows.
- Any new finding, changed head, or changed evidence invalidates a prior `[PASS]`; re-establish the body at the current head.

## Public-audience writing rules

Every authored field is read by people who may never have used the project, now or after a private repository becomes public. Write for that stranger:

- State the problem, the change and the observed contrast in plain sentences in standard English by default, unless the destination project's `AGENTS.md` or equivalent project instructions declare another default language.
- Name things by what they do, not by internal shorthand: no task or spec keys, no bare finding codes, no internal role labels, no CI run or job identifiers and no raw commit SHAs.
- Leave out local machine, user, folder or account names and raw file-path dumps; GitHub already shows changed files in the diff.
- Describe each finding by its human `summary` and outcome, and each check by its `label`, `method` and `result` in prose.
- Keep a finding's severity and status in the documented vocabulary so readers can judge what blocks the merge and what was deferred.

## Readability

- Keep every table cell to one short phrase or sentence; never a paragraph or nested list.
- Dots, parentheses and ordinary punctuation stay unescaped in prose. HTML tags, Markdown metacharacters (`\`, backtick, `*`, `_`, `[`, `]`, `|`, `~`) and a leading `#` are escaped by the renderer; a literal pipe inside a table cell is rendered as `\|`.
- Keep the mandated columns, sections and order; do not add columns or HTML layout beyond the folded `How it was checked` block.
- Keep supporting detail, logs and local paths in a local audit artifact outside the public body; never paste or cite local paths in the body.
