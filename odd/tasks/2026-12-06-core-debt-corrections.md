# Core debt corrections

> **Status:** closed
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-06
> **Closed:** 2026-12-06
> **Disposition:** completed
> **Objective:** Correct three Core-owned defects that the Tismart destination recorded as accepted debt: the response template does not prefer prose and leaves image placement open, the incident validator silently drops a documented timestamp form, and the pull-request workflow requires a byte-exact capture without naming a portable route.
> **Branch:** `fix/core/debt-corrections`
> **Delivery:** One work-unit commit carrying the template, the parser and its tests, the capture guidance and the version bumps, followed by this closure.
> **Runner:** pnpm verify:full

## Specs

- S1 — The response-draft template makes prose the default medium and places images after the prose, preferably at the end, without turning that preference into a fixed rule: an author may place an image earlier when a long response would otherwise separate the reader from the reference. Acceptance: read `references/response-draft-template.md` and find the prose-first statement, the end-of-payload preference, and the exception with its reason.
- S2 — The incident validator parses a local timestamp that carries seconds as well as one that does not, so a header written with seconds keeps the SLA and concurrent-session warnings active instead of silently disabling them. Acceptance: a header carrying `YYYY-MM-DDTHH:MM:SS` yields a defined instant and the warnings evaluate; a malformed timestamp still yields none.
- S3 — The pull-request workflow names a capture route that writes UTF-8 without a byte-order mark on both Windows and Linux, prohibits shell redirection for that write, and requires the written bytes to be checked against the text supplied. Acceptance: read `_pr-workflow-inputs.md`; the capture section names the route, the prohibition and the check, and `SKILL.md` step 9 points at that section.
- S4 — `pnpm verify:full` passes on the delivered tree.

## Tasks

- T1 | S1 | inline (distributed response template) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4b96b7a
- T2 | S2 | inline (validator parser and its tests) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4b96b7a
- T3 | S3 | inline (pull-request capture contract) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4b96b7a
- T4 | S4 | inline (verification) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4b96b7a

## Log

- L1 — 2026-12-06 — Record created after reviewing the Tismart accepted-debt register on request. Three entries name Core-owned surfaces and remain valid at this checkout: DEBT-069 (the response template leaves image placement open and does not prefer prose), DEBT-066(b) (the incident validator accepts only `HH:MM` while the destination's evidence document requires seconds, so the SLA and concurrency warnings silently stop evaluating), and DEBT-071 (the pull-request workflow requires a byte-exact capture but names no portable writing route, and PowerShell 5.1 redirection writes UTF-16). The user set the scope: the image rule is a preference, not a prohibition, and prose is the default medium; DEBT-067, the diagnostic-admission binding, is deferred to a later pull request because it requires a contract decision rather than a correction. Pointer: `knowledge/debt.md` in the destination, entries DEBT-069, DEBT-066, DEBT-071 and DEBT-067.
- L2 — 2026-12-06 — Unit delivered in `4b96b7a4`. The response template states that prose is the default medium and that images follow the prose, at the end by preference, with an author's earlier placement allowed and explained rather than prohibited. `parseLocalTimestamp` accepts an optional seconds part and validates it in the same round-trip check as the other fields; the analysis template spells the accepted form as `YYYY-MM-DDTHH:MM[:SS]`. Two cases cover it: a seconds-bearing `Updated` still raises the concurrent-session warning, and a seconds-bearing local `SLA_start` is no longer reported as invalid. `_pr-workflow-inputs.md` gains `### Writing a capture byte-exactly`, and step 9 of the workflow points at it. Both modified skills advance their metadata version. Pointer: `4b96b7a4`.
- L3 — Close: every spec verified at `4b96b7a4`. S1: the template's payload comment names prose as the default, the end-of-payload preference and the deliberate exception. S2: the parser's regex accepts `(?::(\d{1,2}))?`, the round trip compares seconds, and both new cases pass in the skill's suite. S3: the capture section names the UTF-8 writer, the shell-redirection prohibition and the byte-length check, and the workflow step references it. S4: `pnpm verify:full` green — 422 files formatted, `oxlint` with no diagnostics, every workspace typecheck, 141 incident-workflow tests, 146 CLI unit and 9 end-to-end tests, every other skill suite and the MCP suite. No independent review was requested; verification is automated checks plus self-review. Pointer: `4b96b7a4`.
