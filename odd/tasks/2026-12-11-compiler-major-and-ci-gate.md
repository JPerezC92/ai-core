# Compiler major and CI gate

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-11
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-11
> **Objective:** Adopt the next TypeScript major after a dependency review, and make the repository's verification gates run in continuous integration instead of only on a developer machine.
> **Branch:** build/toolchain/standardize-versions
> **Delivery:** Two work-unit commits on the existing task branch, each independently revertible: the CI gate, then the compiler major with its lockfile. No push or pull request is authorized by this record.
> **Runner:** `pnpm verify:full` and `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks/2026-12-11-compiler-major-and-ci-gate.md`

## Specs

- S1 — The TypeScript compiler is adopted at its next major version and the repository's verification gates still pass. Acceptance: run `pnpm outdated -r`; `typescript` is no longer listed, and `pnpm verify:full` exits zero.
- S2 — Continuous integration runs the repository's verification gates on the runtime declared in the root manifest, installing from the frozen lockfile. Acceptance: read the workflow; it resolves the runtime from the root manifest, runs `pnpm install --frozen-lockfile` and then `pnpm verify:full`, and carries no version literal.
- S3 — The adopted compiler is reviewed against approved source, exact pin, integrity, licence, advisories and install-time execution before it is installed. Acceptance: read the review evidence recorded in the Log; every control names its result, and any control that could not be discharged is recorded as unverified rather than passing.

## Tasks

- T1 | S3 | inline (the review must precede the installation) — Cipher 🔓 (Lead Orchestrator) | done | commit: 178e947
- T2 | S1 | inline (a major compiler upgrade is its own revertible unit) — Cipher 🔓 (Lead Orchestrator) | done | commit: 178e947
- T3 | S2 | inline (a new workflow is its own revertible unit) — Cipher 🔓 (Lead Orchestrator) | done | commit: 9e597e7
- T4 | S2 | inline (the gate's first run exposed the defect it exists to catch) — Cipher 🔓 (Lead Orchestrator) | done | commit: 4ce1465

## Log

- L1 — Authorization: after the critical review, the user authorized adopting the next TypeScript major and fixing the missing CI gate.

````text
actualiza typescript Corrige el CI.
````

- L2 — Dependency review completed before installation (T1). Verdict: APPROVE on the supply-chain controls, with behavioural compatibility resting on S1's gate. Surface: the catalogued `typescript` consumed by eight packages plus its twenty platform binary packages. Approved source: the default registry, `registry.npmjs.org` — the repository declares no `.npmrc`. Pin: exact `7.0.2`. Integrity: `sha512-8FYau96o…` present for the candidate and for every platform package. Licence: Apache-2.0 for the candidate and all twenty platform packages. Advisories: `pnpm audit` reports none — the repository configures no advisory scan, so the pnpm built-in is the instrument used and it is recorded as such. Install-time execution: the candidate declares no lifecycle script, and no platform package declares one. Publisher provenance: no attestation is published, so the control is Tier 3 and unverified; per the review's own rule that is not a finding while the other controls pass. Behavioural risk is bounded by the repository having no consumer of the compiler's programmatic API and by `oxlint-tsgolint` shipping as an independent native binary with no declared dependencies.
- L3 — CI gate delivered in `9e597e7`: `.github/workflows/verify.yml` runs the verification gates from the frozen lockfile on the runtime the root manifest declares, for every pull request and every push to `main`. Inspection confirms the two acceptance conditions of S2: no version literal, and both the frozen install and `pnpm verify:full` are the steps that run. The workflow has not executed on a runner yet; its first run is pending, so the guarantee it establishes is configured and inspected, not observed.
- L4 — Compiler major delivered in `178e947`: `typescript: 7.0.2` replaced `6.0.3` in the single catalog entry, and all nine importers resolve through `catalog:` with no manifest restating a version. S1 observed: `pnpm exec tsc --version` reports `Version 7.0.2`, and `pnpm verify:full` exited 0 — typecheck over the nine packages, 722 tests across eight suites, 9 end-to-end tests, formatting over 430 files, lint, and dependency drift at 35 checks with no violation. The compiler's policy needed no change: the native compiler accepts the shared `module: NodeNext`, `erasableSyntaxOnly`, `verbatimModuleSyntax` and `allowImportingTsExtensions` configuration unchanged.
- L5 — Reopened after publication, 2026-12-11: the first run of the CI gate on pull request 260, head `e073cc3`, concluded `failure` in run `48736840674`. The install step and the whole `pnpm verify` phase passed; `pnpm -r test` failed on two end-to-end CLI tests that exceeded the runner's default five-second budget — `prepare-pr-review-cli.test.ts` at 5882 ms and `incident-lifecycle.test.ts` at 5385 ms — after which the first-fail termination killed three sibling suites. The defect is a test-budget defect exposed by a slower runner, not a behavioural regression in the delivered change. Work unit: state an explicit per-test and per-hook budget in each skill package whose end-to-end tests spawn a CLI. Rollback boundary: the six new `vitest.config.ts` files. The closing entry this record carried is removed while the record is active and is restated at the new closure.
- L6 — Remediation delivered in `4ce1465` and observed: `pnpm verify:full` exited 0 locally over 436 files with the six budgets in place, and the CI gate then ran `success` in `44s` on that head — run `48739279449`, job `Verification gates` `149827230380`, every step green, the only annotation an informational Node.js 20 deprecation notice for `actions/checkout@v4`. The gate is now observed, not merely configured.
- L7 — Close: 2026-12-11. Verified against S1–S3 at the commits named above, with the remediation at `4ce1465` and its CI run `48739279449`. S3's evidence is L2, recorded before the installation. No independent review was requested, so none ran and no verdict is claimed. The limitation carried by the previous closure is resolved: the CI workflow has executed and passed on a runner. Required checks: the local gates and the CI gate all passed. Blockers: none. Disposition: completed.
