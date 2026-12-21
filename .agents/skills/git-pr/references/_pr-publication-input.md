# PR publication input and CLI contract

> The single structured input and unified CLI contract for pull-request publication. One live JSON file per pull request (`<delivery>/pr-publication.json`, `schemaVersion: 2`) is the only manually maintained content; `.agents/skills/git-pr/scripts/pr_publication.ts` validates it, renders `<delivery>/pr-body.md`, runs in-memory local Git and attribution checks, and verifies persisted GitHub state. The canonical Markdown layout stays in `.agents/skills/git-pr/references/_pr-evidence-format.md`.

The input is data, not prose. A field never carries preformatted Markdown, and the rendered description is never stored back into the input. Write words and identifiers plainly without backticks or Markdown control characters; the renderer escapes authored text literally. Every authored field is written for a public audience that may never have used the project: no local paths or machine names, no account names, no internal task or spec keys, no CI run or job identifiers, no head SHAs and no bare finding codes. `headSha`, `baseRef` and `finding.id` remain in this JSON for mechanical checks and are never printed in the rendered body.

Rendering, checking and verifying depend only on the current `pr-publication.json` (plus live Git state for `check-local` and the live persisted capture for `verify`). No command compares against a previous JSON input, body, snapshot or digest.

## Runtime dependency

`.agents/skills/git-pr/scripts/pr_publication.ts` runs natively on Node.js `>=24.12.0` with no build step and one runtime dependency, `zod` (`catalog:` in `package.json`), resolved from this skill's own `node_modules`. No development package is required at run time.

## One-stage and draft publication

| Mode                      | `review` | `review.prNumber` | Test item statuses       |
| ------------------------- | -------- | ----------------- | ------------------------ |
| Normal one-stage creation | present  | omitted           | any of the four statuses |
| Rework / follow-up update | present  | optional (`>= 1`) | any of the four statuses |
| Draft-only creation       | absent   | N/A               | every item `PENDING`     |

Non-pending test items require a `review` record so the folded `How it was checked` block stays bound to `headSha` and `baseRef`.

## Root fields

| Field             | Type         | Required | Meaning                                                                                                                  |
| ----------------- | ------------ | -------- | ------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`   | integer      | yes      | `2`.                                                                                                                     |
| `title`           | string       | yes      | Conventional title in standard English by default, `type(scope): summary` (optional `!` before `:`), at most 72 chars.   |
| `why`             | string array | yes      | One or two unique single-line paragraphs stating the problem or need.                                                    |
| `whatChanged`     | string array | yes      | One to five unique single-line outcome bullets.                                                                          |
| `beforeAfter`     | object       | yes      | `before` and `after` single-line observable contrast.                                                                    |
| `breakingChanges` | object       | no       | `description` and `migration`, both single-line strings. Required exactly when `title` carries `!`, forbidden otherwise. |
| `testPlan`        | array        | yes      | At least two unique test items.                                                                                          |
| `risk`            | object       | no       | `level` (`low`, `medium`, `high`) and one-line `summary` of the overall merge risk.                                      |
| `followUpActions` | string array | no       | Non-empty unique manual actions that run after merge.                                                                    |
| `relatedIssues`   | string array | no       | Non-empty unique entries shaped `Closes #N` or `Relates to #N`.                                                          |
| `review`          | object       | no       | Evidence and review record for one immutable head; present for normal one-stage publishing.                              |

Unknown fields are refused at every level.

## Test item

| Field      | Type   | Required    | Meaning                                                               |
| ---------- | ------ | ----------- | --------------------------------------------------------------------- |
| `text`     | string | yes         | The exact test-plan item: the action and its expected result. Unique. |
| `status`   | enum   | yes         | `PENDING`, `PASSED`, `FAILED`, `NOT_APPLICABLE`.                      |
| `evidence` | object | conditional | Required for `PASSED` and `FAILED`; forbidden otherwise.              |
| `decision` | object | conditional | Required for `NOT_APPLICABLE`; forbidden otherwise.                   |

`evidence` carries `label` (what was checked), `method` (how it was checked, in plain prose), `result` (observed outcome, verdict-only) and `executor` (person or agent that performed the check, named for a public audience). `decision` carries `actor`, `date` (`YYYY-MM-DD`), `statement` and `evidence`. A `PENDING` item carries neither field. A `FAILED` item never renders as a passing check detail. A `NOT_APPLICABLE` item stays unchecked and carries no evidence detail.

## Review record

| Field      | Type    | Required | Meaning                                                                                                  |
| ---------- | ------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `prNumber` | integer | no       | Positive integer pull-request number; omit before `gh pr create`, set on follow-up updates when desired. |
| `headSha`  | string  | yes      | Immutable head, 7 to 64 hexadecimal characters; used for checks, never rendered.                         |
| `baseRef`  | string  | yes      | Base ref with or without `origin/`; used for checks, never rendered.                                     |
| `findings` | array   | yes      | Review findings; `[]` means no findings and omits the rendered findings section.                         |
| `debt`     | array   | yes      | Independent authorized follow-ups; `[]` is valid.                                                        |
| `verdict`  | object  | no       | Closing verdict; omit when no independent review ran or review is incomplete.                            |

## Finding

| Field        | Type     | Required    | Meaning                                                                                  |
| ------------ | -------- | ----------- | ---------------------------------------------------------------------------------------- |
| `id`         | string   | yes         | Sequential `F1`, `F2`, … in discovery order; stable across rounds and never reused.      |
| `summary`    | string   | yes         | Human-readable description of the issue rendered in the Issue column.                    |
| `severity`   | enum     | yes         | `BLOCK` (renders Critical) or `ADVISORY` (renders Moderate, or Low with `level: "low"`). |
| `level`      | enum     | no          | Only `low`, only on `ADVISORY`; renders the Low severity label.                          |
| `status`     | enum     | yes         | `OPEN`, `IN PROGRESS`, `FIXED`, `DEFERRED`, `REJECTED`.                                  |
| `evidence`   | string   | yes         | Finding, fix or refutation evidence.                                                     |
| `resolution` | string   | yes         | Owner and next action, or verified resolution, rendered in the Outcome column.           |
| `acceptance` | decision | conditional | Required for an unresolved finding included in an accepted `ADVISORY` outcome.           |
| `deferral`   | decision | conditional | Required exactly when `status` is `DEFERRED`; its `destination` names the debt register. |

Rendered labels: `BLOCK` renders `Critical`; `ADVISORY` renders `Moderate`, or `Low` with `level: "low"`; statuses render `Open`, `In progress`, `Resolved`, `Deferred` and `Not a defect`. A deferred finding generates its own debt entry; `debt` holds only independent follow-ups and never repeats a finding `id`.

## Debt entry

| Field         | Type   | Required | Meaning                                                                            |
| ------------- | ------ | -------- | ---------------------------------------------------------------------------------- |
| `target`      | string | yes      | The follow-up this entry authorizes. Unique in the array.                          |
| `actor`       | string | yes      | Who authorized it.                                                                 |
| `date`        | string | yes      | `YYYY-MM-DD`.                                                                      |
| `statement`   | string | yes      | What was authorized, rendered as the human-readable open-debt bullet.              |
| `evidence`    | string | yes      | Attributable source of authorization.                                              |
| `destination` | string | yes      | Committed register path and identifier, shaped `<path/to/register.md> (DEBT-NNN)`. |

Every `destination` on a deferred finding or debt entry must name a root-relative `.md` register path and at least one `DEBT-NNN` identifier. `check-local` reads that file from committed `HEAD` and refuses with `DEBT_ENTRY_MISSING` when the file or an entry declaration for the cited identifier is absent; a next-ID allocation counter and prose mentions do not count as entries.

## Verdict

| Field   | Type   | Meaning                               |
| ------- | ------ | ------------------------------------- |
| `kind`  | enum   | `PASS`, `ADVISORY` or `BLOCK`.        |
| `basis` | string | One line stating the readiness basis. |

`PASS` requires no unresolved finding, no `PENDING` or `FAILED` item and a valid `decision` on every `NOT_APPLICABLE` item. `ADVISORY` requires every unresolved finding to be `ADVISORY` with `acceptance` and the basis to name each accepting actor and date. `BLOCK` produces no publication body.

When `review.headSha` differs from the candidate an independent review judged, `basis` names the judged candidate and its returned verdict and identifies later verification of the corrected head as author verification rather than renewed independent approval.

## CLI command contracts

### `render`

```text
node .agents/skills/git-pr/scripts/pr_publication.ts render --input <delivery>/pr-publication.json --output <delivery>/pr-body.md
```

Validates `--input`, renders the canonical Markdown body, validates it against the canonical format and atomically overwrites `--output` (the parent directory must already exist). Writes no `.receipt.json` sidecar. On invalid input, exits `1` and leaves any existing `--output` untouched.

### `check-local`

```text
node .agents/skills/git-pr/scripts/pr_publication.ts check-local --input <delivery>/pr-publication.json --base <base-ref> [--body <delivery>/pr-body.md] [--policy <policy.json>]
```

Executed by Herald 📯. Validates `--input`, renders the canonical body in memory, verifies byte-equality with `--body` when supplied (`BODY_STALE` on mismatch), resolves `HEAD` and `--base` through read-only Git commands, verifies `HEAD` matches `review.headSha` when `review` is present (`HEAD_MISMATCH` on mismatch), validates the checked-out branch name (`BRANCH_NAME_INVALID` when HEAD is detached or the name fails the branch standard), validates every non-merge commit subject in the base..HEAD range (`COMMIT_SUBJECT_INVALID` when a subject fails the conventional title standard; merge commits are skipped), verifies every debt destination cited by a deferred finding or independent debt entry is declared as a `DEBT-NNN` entry in the committed register file at `HEAD` (`DEBT_ENTRY_MISSING` when the register or entry declaration is absent or uncommitted), collects commit messages and changed paths (retaining deleted and binary paths with empty bodies while rejecting non-UTF-8 text files), and scans title, rendered body, commit messages and changed files in memory against `references/_attribution-patterns.json` (or `--policy`). Writes zero files to disk.

The branch standard requires `^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)/[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*$`, at most 60 characters, no embedded calendar date and no `deliver-pending-*` segment. The commit-subject standard requires `type(scope): summary` with the same eleven types, lowercase kebab-case scope, optional `!` breaking mark, lowercase imperative summary, no trailing period and at most 72 characters, aligned with the pull-request title rule.

### `verify`

```text
node .agents/skills/git-pr/scripts/pr_publication.ts verify --input <delivery>/pr-publication.json --persisted <capture.json|-> [--pr <number>] [--head <head-sha>] [--policy <policy.json>]
```

Executed by the writer. Validates `--input`, renders the expected body in memory, decodes the live `gh pr view <number> --json number,headRefOid,baseRefName,headRefName,state,title,body` capture from `--persisted` (either `-` for UTF-8 stdin or a UTF-8 file path without BOM), and confirms:

- `state === "OPEN"`
- `number` matches `--pr` and `review.prNumber` (when present)
- `headRefOid` matches `review.headSha` and `--head` (when present; `--head` is required if `review` is absent)
- `baseRefName` matches normalized `review.baseRef` (when `review` is present)
- `title` equals `publication.title`
- `body` equals the rendered canonical body byte-for-byte
- persisted `title` and `body` have zero attribution matches under `references/_attribution-patterns.json` (or `--policy`)

Extra fields returned by `gh pr view` (such as `url` or `files`) are tolerated. Writes zero files to disk.

### Writing a capture byte-exactly

When passing a file to `--persisted` (such as on Windows PowerShell 5.1, where shell redirection `>` and `Out-File` emit UTF-16LE with a BOM), write the JSON text as UTF-8 without a byte-order mark and without line-ending translation (for example `fs.writeFileSync(path, text, "utf8")` in Node), and confirm the written byte length matches the supplied text.

### Exit codes

- `0` — success; prints a deterministic JSON result to stdout.
- `1` — business refusal (`INPUT_INVALID`, `BODY_INVALID`, `BODY_STALE`, `HEAD_MISMATCH`, `BRANCH_NAME_INVALID`, `COMMIT_SUBJECT_INVALID`, `DEBT_ENTRY_MISSING`, `READBACK_DIVERGED`, `ATTRIBUTION_DETECTED`, `POLICY_INVALID`, or Git range refusals); prints a JSON diagnostic to stdout and creates or modifies no body file.
- `2` — CLI usage error, unreadable/invalid-UTF-8/invalid-JSON IO failure, or Git boundary failure (missing `git`, non-UTF-8 Git output, malformed Git status/numstat, timeout); prints diagnostics to stderr.

## Retired artifacts and commands

`.receipt.json`, `snapshot.json`, `persisted-snapshot.json`, `baseline.json`, `inventory.json`, `paths.json`, `decisions.json`, and the legacy `prepare_pr_review.ts`, `prepare_pr_evidence.ts`, `scan_attribution.ts`, `snapshot`, `prepare-snapshot`, and `prepare-local` interfaces are retired. Schema version 1 inputs are refused.

## Examples

Single-stage publication input with a deferred finding tracked in the project debt register:

```json
{
  "schemaVersion": 2,
  "title": "fix(core-sync): deliver shared rules only with the development unit",
  "why": [
    "Projects that install only the development unit received shared rules pointing to optional skills, catalogs and routing policies they never installed."
  ],
  "whatChanged": [
    "Moved shared routing and catalog references into the development distribution unit.",
    "Filtered OpenCode instructions and Cursor rules so destinations receive only the units they selected."
  ],
  "beforeAfter": {
    "before": "A development-only install delivered 192 files with five lines pointing to missing optional skills and catalogs.",
    "after": "A development-only install delivers 192 files with zero broken references, while a full install delivers 254 files with complete optional units."
  },
  "risk": {
    "level": "medium",
    "summary": "Moves shared rules behind unit selection; full installations keep identical behavior."
  },
  "testPlan": [
    {
      "text": "Development-only install for OpenCode and Cursor contains zero references to unselected units.",
      "status": "PASSED",
      "evidence": {
        "label": "Development-only install",
        "method": "ran CLI init and check in disposable OpenCode and Cursor folders",
        "result": "192 files delivered, zero references to unselected units found",
        "executor": "Authorization review"
      }
    },
    {
      "text": "Full install delivers all three units and routes work as before.",
      "status": "NOT_APPLICABLE",
      "decision": {
        "actor": "PR author",
        "date": "2026-12-15",
        "statement": "This change does not modify full installations.",
        "evidence": "Author scope assessment in the governing change record."
      }
    }
  ],
  "relatedIssues": ["Closes #123"],
  "followUpActions": [
    "Run pnpm aicore apply in enrolled development-only destinations to drop retired references."
  ],
  "review": {
    "headSha": "abc1234def5678abc1234def5678abc1234def56",
    "baseRef": "main",
    "findings": [
      {
        "id": "F1",
        "summary": "Legacy destination inventories on schema v1 need a manual unit field before upgrading",
        "severity": "ADVISORY",
        "status": "DEFERRED",
        "evidence": "Current enrolled destinations already run schema v2",
        "resolution": "Recorded in docs/debt.md (DEBT-066) for the next migration release",
        "deferral": {
          "actor": "Project owner",
          "date": "2026-12-15",
          "statement": "Migrate legacy v1 destination inventories automatically",
          "evidence": "Recorded in docs/debt.md under DEBT-066",
          "destination": "docs/debt.md (DEBT-066)"
        }
      }
    ],
    "debt": []
  }
}
```
