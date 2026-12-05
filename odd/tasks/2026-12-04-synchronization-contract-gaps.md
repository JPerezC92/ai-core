# Synchronization contract gaps

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-04
> **Closed:** 2026-12-04
> **Disposition:** completed
> **Objective:** Close the gaps the core-synchronization feature still recorded as open or stated falsely: a failed collision report must not hide the collisions, a Cursor destination must actually load the Core contract, and three requirements must say what the delivered system does.
> **Branch:** `refactor/core/exclusive-ownership`
> **Delivery:** Four work-unit commits on the current branch: report-write failure, Cursor rule delivery, requirement corrections, closure. No pull request yet.
> **Runner:** pnpm verify:full

## Specs

- S1 — A blocked run whose report cannot be written still names every collision on the terminal and states that the report failed. Acceptance: run `apply` against a destination whose `.aicore/` cannot be written, and read a non-zero outcome whose message lists every collision path and the report-write reason.
- S2 — A Cursor destination receives the contract and the shared rules as always-applied rules written from the single canonical files, and an OpenCode destination receives neither rule. Acceptance: enumerate an editor-cursor destination and observe `.cursor/rules/agent-contract.mdc` and `.cursor/rules/agent-rules.mdc`, each carrying `alwaysApply: true` and the text of its canonical file; enumerate an editor-opencode destination and observe no `.cursor/rules/` entry.
- S3 — R33 states only the guarantee the model provides: the clearance registry cannot express shared ownership, so no path can be delivered as shared and no path becomes a Core-owned destination through a stale shared-ownership declaration; a destination's migration is its own. Acceptance: read R33 in `odd/features/core-synchronization.md` and verify it claims no provenance detection, no migration gate and no content inspection.
- S4 — The feature records the deletion confirmation the engine already performs, and R24 no longer claims an unconditional deletion. Acceptance: read the requirement list and verify one requirement names the confirmation, the decline outcome and the non-interactive outcome, and that R24 is conditioned on it.
- S5 — A registry that declares an unknown delivery format is refused as malformed input rather than silently delivered verbatim. Acceptance: parse a registry declaring `"format": "mdc"` and observe the refusal naming the unknown format.
- S6 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1 | inline (report-write result path and blocked diagnostic) — Cipher 🔓 (Lead Orchestrator) | done | commit: f91b9a7
- T2 | S2, S5 | inline (delivery format, registry row, planner framing, documentation) — Cipher 🔓 (Lead Orchestrator) | done | commit: c3bf39d
- T3 | S3, S4 | inline (durable requirement corrections) — Cipher 🔓 (Lead Orchestrator) | done | commit: b5ace8a
- T4 | S6 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | done | commit: c3bf39d

## Log

- L1 — 2026-12-04 — Record created after the user asked why R33 was left open and whether other requirements contradicted the decided model. Audit found three: R33 demanded provenance awareness the model forbids (no content read, no state, gate or journal), R24 claimed an unconditional deletion the engine gates on confirmation, and R15 claimed a Cursor destination loads its instructions through a native rule file while the registry delivered none. Pointers: `odd/features/core-synchronization.md`, `distribution-clearance.json`.
- L2 — 2026-12-04 — Two decisions taken by the user in conversation. R33 is rewritten rather than enforced: the model provides no provenance signal, so the requirement now states the registry guarantee. Cursor delivery is corrected by delivering the Core contract and rules as always-applied rules, because Cursor loads a rule's own text and never a file a rule points at (`cursor.com/docs/rules` and `/cursor.com/docs/cli/using`, read in this session). Pointer: `odd/features/core-synchronization.md`.
- L3 — 2026-12-04 — First attempt reverted before commit: two extra `.mdc` copies carrying the same text were added under `.aicore/core/knowledge/cursor/` and guarded by a parity test. The user rejected the duplication and asked for generation from the single canonical file. That working set was discarded and replaced. Pointer: this record.
- L4 — 2026-12-04 — Delivered in three commits. `f91b9a7` makes the report writer return a result, so a refused report still leaves the collision paths and the failure reason on the terminal; RED observed first on the previous branch (`Report: [object Object]`, the intended reason), then GREEN. `c3bf39d` adds the `cursor-rule` delivery format: the registry declares it per editor, the planner writes the source bytes behind a fixed always-applied frontmatter, the schema refuses an unknown format, a directory root and an omitted delivery that declare one, and the adoption and operator documents describe it. `b5ace8a` corrects R15, R21, R24 and R33 and adds R34; the feature now reports `achieved`. Pointer: those commits.
- L5 — Close: every spec verified. S1 by the unit spec added in `f91b9a7` (four cases, the report-refusal case failing before the change and passing after). S2 and S5 by `c3bf39d`: the planner writes `---\nalwaysApply: true\n---\n\n` before the source text, the parser accepts `cursor-rule` and refuses an unknown format, a directory root or an omitted delivery that declares one, and the expansion carries the format for Cursor alone. S3 and S4 by `b5ace8a`, read back in the feature file and validated by `validate_feature_file.ts` → `ok`, status `achieved`. S6: `pnpm verify:full` green on the delivered tree — format check over 422 files with no fixes, `oxlint` with no diagnostics, every workspace typecheck, 147 unit and 10 end-to-end CLI tests plus every skill and MCP suite. No independent review was requested; verification is automated checks plus self-review. Pointer: `c3bf39d`, `odd/features/core-synchronization.md`.
