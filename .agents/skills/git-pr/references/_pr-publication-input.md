# PR publication input and CLI contract

> The single structured input and unified CLI contract for pull-request publication. One live JSON file per pull request (`<delivery>/pr-publication.json`) is the only manually maintained content; `.agents/skills/git-pr/scripts/pr_publication.ts` validates it, renders `<delivery>/pr-body.md`, runs in-memory local Git and attribution checks, and verifies persisted GitHub state. The canonical Markdown layout stays in `.agents/skills/git-pr/references/_pr-evidence-format.md`.

The input is data, not prose. A field never carries preformatted Markdown, and the rendered description is never stored back into the input. Write commands and identifiers literally without backticks or Markdown control characters; the renderer escapes authored text literally.

Rendering, checking and verifying depend only on the current `pr-publication.json` (plus live Git state for `check-local` and the live persisted capture for `verify`). No command compares against a previous JSON input, body, snapshot or digest.

## Runtime dependency

`.agents/skills/git-pr/scripts/pr_publication.ts` runs natively on Node.js `>=24.12.0` with no build step and one runtime dependency, `zod` (`catalog:` in `package.json`), resolved from this skill's own `node_modules`. No development package is required at run time.

## One-stage and draft publication

| Mode                      | `review` | `review.prNumber` | Test item statuses       |
| ------------------------- | -------- | ----------------- | ------------------------ |
| Normal one-stage creation | present  | omitted           | any of the four statuses |
| Rework / follow-up update | present  | optional (`>= 1`) | any of the four statuses |
| Draft-only creation       | absent   | N/A               | every item `PENDING`     |

Non-pending test items require a `review` record so `## Test evidence` stays bound to `headSha` and `baseRef`.

## Root fields

| Field             | Type         | Required | Meaning                                                                                     |
| ----------------- | ------------ | -------- | ------------------------------------------------------------------------------------------- |
| `schemaVersion`   | integer      | yes      | `1`.                                                                                        |
| `title`           | string       | yes      | Conventional title, `type(scope): summary` (optional `!` before `:`), at most 72 chars.     |
| `summary`         | string array | yes      | One to three single-line bullets stating why the change exists.                             |
| `breakingChanges` | object       | no       | `description` and `migration`, both single-line strings.                                    |
| `testPlan`        | array        | yes      | At least two unique test items.                                                             |
| `review`          | object       | no       | Evidence and review record for one immutable head; present for normal one-stage publishing. |

Unknown fields are refused at every level.

## Test item

| Field      | Type   | Required    | Meaning                                                               |
| ---------- | ------ | ----------- | --------------------------------------------------------------------- |
| `text`     | string | yes         | The exact test-plan item: the action and its expected result. Unique. |
| `status`   | enum   | yes         | `PENDING`, `PASSED`, `FAILED`, `NOT_APPLICABLE`.                      |
| `evidence` | object | conditional | Required for `PASSED` and `FAILED`; forbidden otherwise.              |
| `decision` | object | conditional | Required for `NOT_APPLICABLE`; forbidden otherwise.                   |

`evidence` carries `action` (exact command or manual action and consumed input), `result` (verdict-only observed output) and `executor` (person or agent that performed the check). `decision` carries `actor`, `date` (`YYYY-MM-DD`), `statement` and `evidence`. A `PENDING` item carries neither field. A `FAILED` item never renders as a passing evidence row. A `NOT_APPLICABLE` item stays unchecked and carries no evidence row.

## Review record

| Field      | Type    | Required | Meaning                                                                                                  |
| ---------- | ------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `prNumber` | integer | no       | Positive integer pull-request number; omit before `gh pr create`, set on follow-up updates when desired. |
| `headSha`  | string  | yes      | Immutable head, 7 to 64 hexadecimal characters.                                                          |
| `baseRef`  | string  | yes      | Base ref with or without `origin/`; the rendered body emits `origin/<baseRef>`.                          |
| `findings` | array   | yes      | Review findings; `[]` means no findings.                                                                 |
| `debt`     | array   | yes      | Independent authorized follow-ups; `[]` is valid.                                                        |
| `verdict`  | object  | no       | Closing verdict; omit when no independent review ran or review is incomplete.                            |

## Finding

| Field        | Type     | Required    | Meaning                                                                                     |
| ------------ | -------- | ----------- | ------------------------------------------------------------------------------------------- |
| `id`         | string   | yes         | Sequential `F1`, `F2`, … in discovery order; stable across rounds and never reused.         |
| `severity`   | enum     | yes         | `BLOCK` or `ADVISORY`; fixed at review and never changed by status.                         |
| `status`     | enum     | yes         | `OPEN`, `IN PROGRESS`, `FIXED`, `DEFERRED`, `REJECTED`.                                     |
| `evidence`   | string   | yes         | Finding, fix or refutation evidence.                                                        |
| `resolution` | string   | yes         | Owner and next action, or verified resolution.                                              |
| `acceptance` | decision | conditional | Required for an unresolved finding included in an accepted `ADVISORY` outcome.              |
| `deferral`   | decision | conditional | Required exactly when `status` is `DEFERRED`; its `destination` names the debt destination. |

A deferred finding generates its own debt entry; `debt` holds only independent follow-ups and never repeats a finding `id`.

## Debt entry

| Field         | Type   | Required | Meaning                                                   |
| ------------- | ------ | -------- | --------------------------------------------------------- |
| `target`      | string | yes      | The follow-up this entry authorizes. Unique in the array. |
| `actor`       | string | yes      | Who authorized it.                                        |
| `date`        | string | yes      | `YYYY-MM-DD`.                                             |
| `statement`   | string | yes      | What was authorized.                                      |
| `evidence`    | string | yes      | Attributable source of authorization.                     |
| `destination` | string | yes      | Record that will hold the follow-up.                      |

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

Executed by Herald 📯. Validates `--input`, renders the canonical body in memory, verifies byte-equality with `--body` when supplied (`BODY_STALE` on mismatch), resolves `HEAD` and `--base` through read-only Git commands, verifies `HEAD` matches `review.headSha` when `review` is present (`HEAD_MISMATCH` on mismatch), collects commit messages and changed paths (retaining deleted and binary paths with empty bodies while rejecting non-UTF-8 text files), and scans title, rendered body, commit messages and changed files in memory against `references/_attribution-patterns.json` (or `--policy`). Writes zero files to disk.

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
- `1` — business refusal (`INPUT_INVALID`, `BODY_INVALID`, `BODY_STALE`, `HEAD_MISMATCH`, `READBACK_DIVERGED`, `ATTRIBUTION_DETECTED`, `POLICY_INVALID`, or Git range refusals); prints a JSON diagnostic to stdout and creates or modifies no body file.
- `2` — CLI usage error, unreadable/invalid-UTF-8/invalid-JSON IO failure, or Git boundary failure (missing `git`, non-UTF-8 Git output, malformed Git status/numstat, timeout); prints diagnostics to stderr.

## Retired artifacts and commands

`.receipt.json`, `snapshot.json`, `persisted-snapshot.json`, `baseline.json`, `inventory.json`, `paths.json`, `decisions.json`, and the legacy `prepare_pr_review.ts`, `prepare_pr_evidence.ts`, `scan_attribution.ts`, `snapshot`, `prepare-snapshot`, and `prepare-local` interfaces are retired.

## Examples

Single-stage publication input (ready for the first `gh pr create`, without `prNumber` or optional verdict):

```json
{
  "schemaVersion": 1,
  "title": "fix(review): preserve evidence during publication",
  "summary": ["Preserve verified review evidence during pull request publication."],
  "testPlan": [
    {
      "text": "Run the focused git-pr suite and confirm all tests pass.",
      "status": "PASSED",
      "evidence": {
        "action": "pnpm --dir .agents/skills/git-pr test",
        "result": "Tests 91 passed (91); exit 0.",
        "executor": "Cipher"
      }
    },
    {
      "text": "Verify the optional platform-specific path on the affected platform.",
      "status": "NOT_APPLICABLE",
      "decision": {
        "actor": "PR author",
        "date": "2026-12-15",
        "statement": "This change does not affect the platform-specific path.",
        "evidence": "Author scope assessment in the governing change record."
      }
    }
  ],
  "review": {
    "headSha": "abc1234def5678abc1234def5678abc1234def56",
    "baseRef": "main",
    "findings": [],
    "debt": []
  }
}
```
