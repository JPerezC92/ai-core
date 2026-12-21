---
name: architecture-review
description: Reviews a change candidate for conformance to the agnostic implementation architecture (C1-C15), its application shapes (B/F/P) and selected stack guide, as pass 1 of the fail-fast review order. Use when a change touches layers, domain models, ports, boundaries, composition or framework integration, before code-review and test-review.
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 1.0.0
---

## What I do

Audit one change candidate against the implementation architecture contract and return findings with exact rule citations. This is **pass 1** of the monotonic fail-fast review order: `architecture-review` → `code-review` → `test-review`. Resolve structural findings here before pass 2 edits the code they would move.

Mode selection — **Mode A self-review** and **Mode B independent review**, including the independent-reviewer packet and report vocabulary — is owned by `code-review` → `## What I do`, `## Choose the mode` and `## What an independent reviewer must receive — Mode B`. Apply those rules unchanged and do not restate them here.

## When I run

Run only when the candidate touches architectural structure: layers, folders, domain models, ports, adapters, composition, public boundaries, or a new external interface. When the change is local code quality only, record that pass 1 was not run and continue with `code-review`.

Load only the touched surfaces: the unit's approved or `C11`-derived complexity level and its project instructions, the common contract sections for the responsibilities involved, the applicable shape, and the selected stack guide's mapping. Read `.aicore/core/architecture/README.md` → `## Purpose and selection` before applying rules; missing guide coverage follows its agnostic fallback and is never a defect.

## Inputs

- The exact candidate: changed paths and content identity, never a summary alone.
- The architecture owner texts selected through `.aicore/core/architecture/README.md`: `.aicore/core/architecture/implementation/architecture.md` (C1–C15), applicable shapes in `.aicore/core/architecture/implementation/shapes/` (B, F, P), and the selected implementation guide in `.aicore/core/architecture/implementation/stacks/`.
- The complexity level for each touched independently deployable unit — approved in the project's instructions or architecture where one is recorded, otherwise derived from the `C11` criteria; a project-level architecture decision requires declaration in the project's own instructions, while a working classification such as an L1 script needs no record (`C11`).

If a required owner text is unreadable, report the gap as unverified; never infer its rules from another document or another stack.

## Procedure

1. **Complexity and application shape (`C11`, shape B/F/P).** Identify the approved level where one exists, otherwise derive it from the `C11` criteria, and verify the candidate remains within it: no L3 layer folders or operation classes imposed at L1/L2, no L2/L3 boundary bypassed, and a project-level architecture decision declared in the project's own instructions. Never require a record or declaration for a working classification such as an L1 script; flag any rule applied to a component whose responsibility does not exist.
2. **Structural boundaries and dependencies (`C1`, `C2`, `C12`, `C13`, structural `C15`).** Trace static imports on the touched surfaces: domain free of frameworks, IO, loggers and console; domain ports speaking domain types; application free of frameworks and concrete adapters; interface handlers delegating inward; infrastructure adapters importing domain only and never application operations or interface modules; environment and configuration read once at composition or startup; no circular imports and no cross-feature imports of internal adapters, repositories, helpers or presentation modules at L2/L3.
3. **Application operations (`C3`).** At L3, verify each application operation is a class or the language's equivalent exposing one `execute()`, receives its collaborators by constructor injection, stays one named business operation per module or file with a business-outcome name, and is not a standalone function, a `Service`/`Manager`/`Helper`/`Processor`/`Util` bucket, or an operation re-declared in a composition root; flag an L3 operation implemented as an independent function or a pass-through wrapper without a real need. At L1/L2 impose no operation form and demand no `execute()` or class.
4. **Domain model, naming and anti-anemia (`C2`, `C8`, `C10`, `C15`).** For every touched domain entity or value object, name the behavior that enforces each invariant and legal transition, how identity, owned children and exposed collections are protected, and how creation differs from reconstitution. Flag getter-plus-factory types whose rules live in callers or use cases, primitive obsession where a value object or closed type is required, and mapping or transport concerns placed in domain. Check stable domain error codes and messages (`C2`) and the semantic concept-role names for artifacts that actually exist (`C10`). Do not invent entities, aggregates or events for data-only records (`C8`).
5. **Failures, mapping and external contracts (`C4`, `C5`, `C6`, `C14`).** Verify expected business failures are returned as values while unexpected exceptions propagate, no exception is swallowed silently (`C5`, `C15`), syntactic validation stays at the interface edge and semantic invariants in the domain, mapping happens once at the boundary that owns the representation, no serialization occurs inside an operation, outbound IO timeouts live at the boundary or port, and touched published contracts stay compatible for their channel.
6. **Repositories, transactions and pure helpers (`C7`, `C9`).** Verify repository and projection ports carry domain objects or framework-free projections, commit and transaction coordination stay outside repositories, event publication follows successful persistence, and pure helpers carry no artificial use-case wrapper.
7. **Shape and stack specifics (B/F/P, guide mapping).** Apply the selected shape obligations and the guide's language mapping for the responsibilities involved; cite the guide's mapped obligation through its owning `C`/`B`/`F`/`P` identifier rather than treating a guide sentence as a new rule.

## Findings and citations

- Report only what you can evidence from the candidate and the owner text; point at `file:line` for every finding.
- Every `[FAIL]` finding (severity `BLOCK`) MUST cite the exact `file:line` and the exact governing rule identifier: `C1`–`C15`, `B1`–`B4`, `F1`–`F4` or `P1`–`P4`, matching the owner contract section. An `ADVISORY` row cites the same. A row without an identifier is not a finding.
- Report `[UNCERTAIN]` only when a contradiction between owners or missing authority leaves a decision unresolved; a gap in guide coverage never qualifies on its own.
- Severity and verdict vocabulary follow `code-review` → `## Report format — Mode B output`; pass 1 returns the same numbered format so later passes do not duplicate the same row.

## Cross-pass handoff

Own the structural side of `C15`: environment and configuration read once at composition or startup, domain free of logger and IO handles, outbound IO timeouts at the boundary or port, acyclic module imports and no cross-feature internal reach-ins. Leave repeated raw literals and magic strings or numbers, silent `catch` bodies inside local functions, argument mutation and boolean behavior-splitting flags to pass 2 (`code-review`), and leave `T1`–`T21` test design to pass 3 (`test-review`).

When a finding is structural, report it as `BLOCK` and stop the dependent code-quality edits until it is resolved; when later passes expose a structural defect, return to pass 1 for that surface before accepting their verdicts.

## Evidence to return

State the candidate identity, every touched surface and owner text read, and each rule group actually applied. Name every changed path or surface left unreviewed and any material coverage gap with its reason; a material gap prevents an unqualified `[PASS]`. Record whether the review ran in Mode A or Mode B and never describe Mode A as independent verification.

## Output

```
[PASS] | [ADVISORY] | [BLOCK] — one-sentence basis (candidate and touched surfaces)
1. <file>:<line> — <finding> — <C#|B#|F#|P#> — <fix> — [FAIL] | [ADVISORY]
```

A `[FAIL]` row is a blocking finding (severity `BLOCK`) and always carries its exact rule identifier; an `[ADVISORY]` row is worth fixing without withholding readiness. `[PASS]` means zero open findings in the touched scope. An observation requiring no action is an INFO note, never a finding.

## Hard limits

- Mode B is read-only on source, tests, records and configuration; Mode A edits only in-scope defects under the task's existing authority. No Git or GitHub command in either mode; Git-derived input arrives from the release owner.
- Never restate a rule from `C1`–`C15` or a shape as a competing statement; cite the owner and apply it.
- Do not judge test design here; `test-review` owns `T1`–`T21` and the `T8` verdict once pass 2 freezes code and error paths.
- Do not report style preferences or invent a rule from a stack guide; cite the owner identifier and let the guide's status stand.
