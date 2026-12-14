# Distribution units

> **Status:** active
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-13
> **Objective:** Each cleared record declares its distribution unit, and a destination can be enrolled, updated and verified for the development unit alone — receiving the baseline and the development content without the incident content.
> **Branch:** feat/core-sync/select-distribution-units
> **Delivery:** One branch and its pull request, reviewed before any merge; the merge goes through the pull request. The registry gains a required `unit` per record (schema 2); the engine gains a repeatable `--unit`, records the selection in the destination inventory and reports the units it verified. Documentation, feature requirements and tests travel with the same change.
> **Runner:** `pnpm --dir cli/aicore test`, `pnpm --dir cli/aicore test:e2e`, `pnpm verify`

## Specs

- S1 — Every cleared record declares one unit, and a record that does not is refused as malformed input. Acceptance: run a synchronization against a registry whose record omits `unit`; it exits 2 naming the record and the valid units, and writes nothing.
- S2 — A destination can select the units it receives, with the baseline always included. Acceptance: enroll an empty destination with `--unit development`; it receives the baseline and development payload, and no incident payload path.
- S3 — The selection is recorded with the installation and reused. Acceptance: after S2, run `apply` with no `--unit`; no incident path appears and the inventory still records the development unit.
- S4 — An installation that names no unit is unchanged. Acceptance: enroll an empty destination with no `--unit`; every cleared path for both selectable units is delivered and the inventory records no narrowed selection.
- S5 — Narrowing an installation lists the difference and deletes only on confirmation. Acceptance: run `apply --unit development` against a full installation with no terminal; every incident payload path is listed, nothing is deleted, and the inventory is unchanged.
- S6 — Verification reports the selection and writes nothing. Acceptance: run `check` on the development-only destination; it exits 0 with the units it verified, while `check --unit development` against a full installation reports drift and leaves the inventory byte-identical.
- S7 — A unit the build does not offer is refused by name. Acceptance: pass `--unit operations` or `--unit baseline`; the run exits 2 naming the value and the selectable units, and nothing is written.

## Tasks

- T1 | S1, S2, S3, S4, S5, S7 | inline (the registry schema, the engine selection and the delivery wiring are one behavior and cannot ship separately) — Cipher 🔓 (Lead Orchestrator) | done | commit: d7ffa16
- T2 | S6 | inline (the verification message observes the same selection, so it travels with T1) — Cipher 🔓 (Lead Orchestrator) | done | commit: d7ffa16
- T3 | S2, S3 | inline (the adoption documentation and the operator skill state the route the engine now offers) — Cipher 🔓 (Lead Orchestrator) | done | commit: d7ffa16

## Log

- L1 — Authorization. The user asked that the distribution improvement already made in the AiCore Lab copy be carried into this project, and only the part that separates the distribution from the software-development content. The plan was approved with a careful review for this part. The request, translated from the user's Spanish:

````text
Now what I need is for the same improvement in the distribution that we made in the AiCore Lab copy project to be carried over to the original project. Please, only the improvement as far as separating the distribution from the software development part.
````

- L2 — Source of the change. It is the AiCore Lab copy's merged commit `f020f35` (its pull request #2), which made the same change against the same registry and engine. This checkout has no repository relationship with that copy, so the commit was applied onto `main` at `55e98ab` and three text conflicts were resolved rather than taking the commit as a fast-forward.
- L3 — Measurement of this checkout. A full installation writes 257 files. A development-only installation writes 196 of them, and the 61 incident files it leaves behind are 57 under `.agents/skills/incident-workflow/`, three under `.aicore/core/knowledge/diagnostics/` and `.aicore/core/knowledge/escalation-policy.md`. The registry holds 28 rows: 6 baseline, 19 development and 3 incident.
- L4 — The two rows this checkout still distributes, which the copy had already removed, are the one decision the source commit could not make. `.opencode/opencode.jsonc` is baseline: it is the harness configuration every enrolled destination needs, and the README already declares it non-excludable. `.opencode/agents/` is development: its agent specification is the Git and pull-request executor, which belongs to the development lifecycle. Neither changes what a development-only installation receives.
- L5 — Live validation at the delivered head, over the real CLI and disposable destinations. A development-only enrollment applied 196 files, held 0 incident files, recorded `units: [development]` in `.aicore/core.yaml` and verified as `current (units: baseline, development)`. A full enrollment applied 257 files including the 61 incident files, wrote no `units` key and verified as `current (units: baseline, development, incident)`.
- L6 — Blocked: the independent review of this branch and the merge through its pull request. Once the pull request merges, both are recorded here and the record closes.
