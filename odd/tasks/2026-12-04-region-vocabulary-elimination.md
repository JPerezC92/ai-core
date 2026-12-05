# Region vocabulary elimination

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-04
> **Closed:** 2026-12-04
> **Disposition:** completed
> **Objective:** Remove the last trace of the retired core/project split from the distributed instruction set, so no skill or agent asserts a two-part file, a region marker, or a heading the document no longer has.
> **Branch:** `refactor/core/exclusive-ownership`
> **Delivery:** One work-unit commit on the current branch carrying the structural change, this record, and the reference correction. No pull request of its own; it rides delivery #252.
> **Runner:** pnpm verify:full

## Specs

- S1 — No distributed file carries the wrapper heading that named the core region, the prohibition sentences that named its markers, or the region vocabulary that described a two-part file. Acceptance: search the source tree for the wrapper title and for the marker pair and find no occurrence in a distributed file.
- S2 — Every cross-reference to a re-levelled section names the level that section now has. Acceptance: compare each backticked heading reference in the live instruction set against the level its target heading actually carries and find no mismatch.
- S3 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1, S2 | inline (structural re-levelling and reference correction) — Cipher 🔓 (Lead Orchestrator) | done | commit: 91c2948
- T2 | S3 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | done | commit: 91c2948

## Log

- L1 — 2026-12-04 — Record created after the work, and that timing is disclosed rather than hidden: the user ordered the removal while reviewing an earlier patch, and the edits were made before this record existed. Earlier records in this repository were created under the same correction and disclose it the same way. Pointer: this record.
- L2 — 2026-12-04 — A first attempt renamed the wrapper instead of removing it, which preserved the structure and changed only its label. The user rejected that as a patch. This delivery removes the heading from the ten files that carried it, promotes the sections it grouped by one level, and corrects every reference to a promoted section. The section-level headings are unchanged for the sections that were not under a wrapper. Pointer: `91c2948`.
- L3 — Close: S1 and S2 verified on the delivered tree. S1: a repository-wide search for the wrapper title returns only a closed historical record, and the only file that carried real marker lines is a distributed example that no longer does. S2: an ad-hoc comparison over the live instruction set found nine stale references — seven produced by this change, two pre-existing — and all nine are corrected; the check is not part of `pnpm verify` and is reported as a manual verification, never as an automated gate. S3: `pnpm verify:full` green — 422 files formatted, `oxlint` clean, every workspace typecheck, 147 CLI unit and 10 end-to-end tests, every skill suite and the MCP suite. No independent review was requested; verification is automated checks plus self-review. Pointer: `91c2948`.
