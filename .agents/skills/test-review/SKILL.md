---
name: test-review
description: Reviews a change candidate for conformance to the agnostic testing architecture (T1-T21), its selected stack guide, and the final T8 test-distribution verdict, as pass 3 of the fail-fast review order. Use when a change adds or edits tests, test organization or test boundaries, after code-review freezes code and error paths.
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 1.0.0
---

## What I do

Audit one change candidate against the testing architecture contract and return findings with exact rule citations plus the final test-distribution verdict. This is **pass 3**, the final pass, of the monotonic fail-fast review order: `architecture-review` → `code-review` → `test-review`. Run it only after pass 2 settles code and error paths, because a later code change invalidates measured test boundaries and counts.

Mode selection — **Mode A self-review** and **Mode B independent review**, including the independent-reviewer packet and report vocabulary — is owned by `code-review` → `## What I do`, `## Choose the mode` and `## What an independent reviewer must receive — Mode B`. Apply those rules unchanged and do not restate them here.

## When I run

Run when the candidate adds, edits or moves tests, test helpers, test configuration or a test-owning unit. When no test surface is touched, record that pass 3 was not run rather than manufacturing a verdict.

Load only touched surfaces: `.aicore/core/architecture/testing/architecture.md` (`T1`–`T21` and the stack-guide selection rules), the applicable guide in `.aicore/core/architecture/testing/stacks/` for its documented specifics, and each test-owning unit's approved or `C11`-derived complexity level where its target depends on it (a project-level architecture decision is declared in the project's own instructions; an L1/L2 working classification needs no record). Missing guide coverage follows `T24`–`T25` and does not block the review.

## Inputs

- The exact candidate: changed paths and content identity, never a summary alone.
- The test-owning units touched and the tests each declares.
- Verified case counts by the boundary each test actually exercises, and the project's reviewed test command from `T19`.
- The established complexity level for each touched test-owning unit when `T2` depends on it — approved where recorded or derived from the `C11` criteria, without requiring a record for an L1/L2 classification.

Report missing required evidence as a finding, not an assumption; a passing test run is supplied evidence, not conformance (`T9`, `T21`).

## Procedure

1. **Boundaries and targets (`T2`–`T5`, `T14`, `T17`).** Check every touched test sits at an approved target for its level: use case `execute()` with ports doubled; UI unit with the real component and composition point bound and only the service or data module doubled; at L1/L2 only, the parser/loader or pure-rule/transformation targets. Integration exercises one adapter against a real isolated dependency; end-to-end exercises the assembled entry point and carries unique end-to-end regression value. Flag mocked units under test, doubled stores, compensated higher-level tests, or a fourth boundary.
2. **Failures and classification (`T3`, `T6`, `T7`).** Verify business failures assert returned domain values, boundary or programming exceptions are never returned as domain errors, and presentation routing keeps the classification.
3. **Cheapest boundary and distribution (`T8`, `T9`, `T21`).** Test the owning boundary; flag duplicate assertions across levels and tests above the cheapest sufficient boundary without explicit justification. Count verified cases by the boundary actually exercised for each test-owning unit and for the repository aggregate, never by directory or suffix. Keep three results distinct on the frozen candidate: one ordering verdict per unit (every touched unit and every other unit with available evidence), the numeric aggregate counts, and repository-wide conformance, which requires evidence covering every test-owning unit. Report:
   - `COMPLIANT` for a unit when its own counts satisfy `unit > integration > end to end`; repository-wide `COMPLIANT` only when every test-owning unit satisfies the ordering with evidence;
   - `EXCEPTION REQUIRED` when any unit's verified counts violate the ordering; name that unit, its measured counts and reason; only the user may accept an exception, never this skill. A change authorized as remediation may still proceed with an unaccepted deviation remaining in another unit when it holds or improves its touched units, worsens no unit, keeps every remaining deviation reported, and removes no unique regression coverage; it neither records an acceptance nor claims repository-wide compliance;
   - `UNVERIFIED` when required scoped evidence or a unit's counting evidence is missing; an aggregate that fits the ordering never masks a violating or unmeasured unit.
4. **Organization, data and isolation (`T10`–`T18`).** Verify one `tests/` directory per test-owning unit with only the level directories that hold tests, no role-mirrored nested folders, one behavioral concern per module and describe group, applicable naming conventions, factories for domain objects and closed-vocabulary values from their owners (`T15`), one mocking library, and hermetic tests.
5. **Guide selection and guidance (`T1`, `T20`, `T22`–`T29`, `T30`–`T36`).** Apply guide status and scope; a `proposed` or `superseded` guide cannot support a verdict, a destination binding must not weaken the contract, and an uncovered concern uses the agnostic contract instead of another stack's convention.

## Findings and citations

- Point every finding at `file:line` and cite the exact rule identifier `T#`; cite `C#`, `B#`, `F#` or `P#` when the defect is an architectural boundary that testing exposes. A row without an identifier is not a finding.
- Every `[FAIL]` finding (severity `BLOCK`) MUST carry the exact `file:line` and rule identifier; report it in `code-review` → `## Report format — Mode B output` form.
- Report `[UNCERTAIN]` only when a real contradiction, missing authority, or a file outside the declared review scope leaves a decision unresolved (`T14`); a gap in guide coverage never qualifies on its own.

## Counting method

Count a test at the boundary it actually exercises on the settled candidate: a unit case exercises an approved unit target with collaborators doubled, an integration case exercises one adapter across a real isolated dependency, and an end-to-end case exercises the assembled entry point with real composition. Directory names, file suffixes and test titles never decide the count. Report per unit and aggregate counts with the evidence behind each count, and keep the execution result and its exit status beside the distribution verdict, never inside it.

## Output

Use the shared verdict and finding format, followed by one distribution line per touched unit and per other test-owning unit needed for the repository-wide claim, then the numeric aggregate:

```
[PASS] | [ADVISORY] | [BLOCK] — one-sentence basis
Distribution: <unit> — unit <n> · integration <n> · e2e <n> — COMPLIANT | EXCEPTION REQUIRED | UNVERIFIED (<basis>)
Aggregate: unit <n> · integration <n> · e2e <n> — counts only; repository-wide conformance: COMPLIANT | EXCEPTION REQUIRED | UNVERIFIED (<units covered>)
1. <file>:<line> — <finding> — <T#> — <fix> — [FAIL] | [ADVISORY]
```

A `[FAIL]` row is a blocking finding (severity `BLOCK`) and always carries its exact rule identifier; an `[ADVISORY]` row is worth fixing without withholding readiness. `[PASS]` means zero open findings in the touched scope and either repository-wide `COMPLIANT` or a remediation change whose remaining deviation in another unit is reported as `EXCEPTION REQUIRED`; repository-wide `COMPLIANT` requires evidence for every test-owning unit. An execution result is reported beside the verdict, never as the verdict (`T21`).

## Cross-pass handoff

When a touched test exposes an architectural defect — a missing L3 operation class, a misplaced boundary, or overlapping layers — cite the owning `C#`/`B#`/`F#`/`P#` identifier and send that surface back to `architecture-review` before accepting this verdict. When code and error paths change after this pass, rerun the affected tests and their distribution counts; do not carry an earlier verdict onto the changed candidate.

## Evidence to return

State the candidate identity, every touched test-owning unit, the tests and counts inspected, whether each guide applied is `reference`, and every changed path or material coverage gap left unreviewed. Record whether the review ran in Mode A or Mode B and never describe Mode A as independent verification.

## Hard limits

- Mode B is read-only on source, tests, records and configuration; Mode A edits only in-scope defects under the task's existing authority. No Git or GitHub command in either mode; Git-derived input arrives from the release owner.
- Never accept, waive or interpret a distribution exception; record `EXCEPTION REQUIRED` and name it for the user.
- Never restate a `T` rule as a competing statement; cite the owner and apply it.
