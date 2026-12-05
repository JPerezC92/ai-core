# Source revision removal

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-05
> **Closed:** 2026-12-05
> **Disposition:** completed
> **Objective:** Remove the source revision from synchronization: it is a pin the operator declares and the tool cannot verify, so it buys no provenance and costs a required argument, an inventory field and a verification branch.
> **Branch:** `refactor/cli/remove-source-revision`
> **Delivery:** One work-unit commit carrying the CLI surface, the inventory schema, verification, tests, documentation and durable requirements, followed by this closure.
> **Runner:** pnpm verify:full

## Specs

- S1 — No command accepts, requires or reads a source revision. Acceptance: run `sync`, `apply`, `init` and `check` with no `--source-revision` argument and with `AICORE_SOURCE_REVISION` unset; none is refused for a missing revision, and `--source-revision` is refused as an unrecognized argument.
- S2 — The inventory records no revision. Acceptance: save a document and read the file back; it carries no `core_revision` key, and a document that still carries one loads and loses it on the next save without a migration step.
- S3 — `check` reports presence and inventory consistency only, and the loss of the revision test is stated rather than hidden. Acceptance: sync a destination and run `check`; it reports current without any revision comparison, and an inventory carrying any `core_revision` value does not make it drift.
- S4 — The removal leaves no trace in source, CLI help, tests, distributed documentation or durable requirements: `source-revision`, `AICORE_SOURCE_REVISION`, `core_revision` and `coreRevision` are gone, and the two feature requirements that stated the revision guarantee are rewritten to the guarantee that remains.
- S5 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1 | inline (CLI surface, settings, request type) — Cipher 🔓 (Lead Orchestrator) | done | commit: 413d7f5
- T2 | S2 | inline (inventory schema and serialization) — Cipher 🔓 (Lead Orchestrator) | done | commit: 413d7f5
- T3 | S3 | inline (verification outcome) — Cipher 🔓 (Lead Orchestrator) | done | commit: 413d7f5
- T4 | S4 | inline (tests, documentation, durable requirements) — Cipher 🔓 (Lead Orchestrator) | done | commit: 413d7f5
- T5 | S5 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | done | commit: 413d7f5

## Log

- L1 — 2026-12-05 — Record created after the user questioned the required Git hash, accepted the analysis that it is a self-declared pin rather than a verification, and chose complete removal over keeping it optional. The accepted consequence is stated in S3: `check` no longer distinguishes a destination holding older bytes from one holding current bytes, because the revision was the only content-agnostic staleness signal. The user also confirmed that an earlier mention of a cache was a slip and is out of scope.
- L2 — 2026-12-05 — Unit delivered in `413d7f55`: the option, the environment variable, both revision patterns, the resolution rule, the request field, the inventory field and its serialization, and the `check` comparison are gone. A legacy inventory carrying `core_revision` loads and loses the key on the next save, covered by a new integration case. `check`'s reachable failures are now a missing desired path and a managed path the distribution dropped; the revision-drift branch, its unit case and the `sync-revision` end-to-end case are removed rather than left unreachable. Pointer: `413d7f55`.
- L3 — 2026-12-05 — Self-review under the `code-review` Mode A rubric, on the candidate that became `413d7f55`, found five in-scope defects and each was fixed before the commit: two dead test-helper exports (`makeSettings`, `OTHER_REVISION`), a dead harness export (`REVISION`), two fixtures that still wrote `core_revision`, an unused `settings` dependency on `SynchronizeDestination`, and a test helper plus end-to-end module that exercised the removed capability. Documentation drift in `README.md`, the operator skill and requirements R6, R9 and R12 was corrected in the same pass. This is self-review, never independent verification. Pointer: `413d7f55`.
- L4 — Close: every spec verified at `413d7f55`. S1: the parser rejects `--source-revision` as an unrecognized option, covered by a new unit case; help lists no revision option and an end-to-end case asserts the string is absent; `AICORE_SOURCE_REVISION` is no longer read. S2: the writer emits `schema` and `editor` only, asserted by the integration and end-to-end suites, and the legacy-key case proves the load-and-drop path. S3: the drift branch and its test are removed, `check` reports presence and inventory only, and R9 states explicitly that it does not compare content or claim the newest bytes. S4: no live source, help, test or distributed document names the removed identifiers. S5: `pnpm verify:full` green — 422 files formatted, `oxlint` with no diagnostics, every workspace typecheck, 146 CLI unit and 9 end-to-end tests, every skill suite and the MCP suite. No independent review was requested. Pointer: `413d7f55`.
