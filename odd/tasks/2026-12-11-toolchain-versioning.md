# Toolchain versioning

> **Status:** closed
> **Disposition:** completed
> **Closed:** 2026-12-11
> **Owner:** Cipher 🔓 (Lead Orchestrator)
> **Created:** 2026-12-11
> **Objective:** One root declaration for the Node runtime and one catalog for shared dependency versions, with the distributed skill packages reading from that catalog, applied together with a patch/minor refresh.
> **Branch:** build/toolchain/standardize-versions
> **Delivery:** Three work-unit commits on one non-base branch, each independently revertible: `897cc96` consolidates the runtime declaration, the workspace membership, the catalog and the drift check; `ced5e3a` moves the distributed skill packages onto the catalog; `736e2bd` adopts the patch and minor releases. No push or pull request is authorized by this record.
> **Runner:** `pnpm verify:full` and `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks/2026-12-11-toolchain-versioning.md`

## Specs

- S1 — The Node.js runtime is declared once, in the root manifest, and no package that lives only in this checkout declares it again. Acceptance: read the root manifest, `cli/aicore/package.json` and `mcp-servers/system-one/package.json`; only the root declares `engines.node`.
- S2 — The six distributed skill packages keep their own runtime declaration. Acceptance: read each of the six `.agents/skills/*/package.json` files; each still declares `engines.node`.
- S3 — An installation under a Node.js version outside the declared range fails instead of warning. Acceptance: in a throwaway workspace declaring a range that excludes the running version and `engineStrict: true`, `pnpm install` exits non-zero and names the engine requirement.
- S4 — Continuous integration installs the runtime declared in the root manifest and the workflow carries no version literal. Acceptance: read `.github/workflows/mcp-launch-windows.yml`; it uses `node-version-file` pointing at the root manifest and has no `node-version:` value.
- S5 — A third-party dependency used by more than one workspace package — a distributed skill package included — is declared once in the workspace catalog and referenced as `catalog:`. Acceptance: inspect all nine workspace manifests; every catalogued dependency resolves through `catalog:` and its version appears only in the catalog.
- S6 — A workspace package that restates a catalogued version fails verification, naming the package and the dependency. Acceptance: set one catalogued dependency to a literal version in one workspace package and run `pnpm check:versions`; it exits non-zero and names that package and dependency.
- S7 — `mcp-servers/system-one` is a workspace member with no lockfile of its own, and the recursive workspace commands cover it without a special-case invocation. Acceptance: inspect `pnpm-workspace.yaml` and the root scripts, then run `pnpm -r typecheck`; typecheck executes for that package.
- S8 — The System One MCP server resolves its runtime dependencies from the workspace installation. Acceptance: resolve `zod` and `@modelcontextprotocol/server` from `mcp-servers/system-one`; both resolve.
- S9 — Patch and minor dependency updates are applied and no major-version upgrade is applied in this change. Acceptance: run `pnpm outdated -r`; the patch and minor rows are gone and `typescript` and `cross-spawn` remain on their current major.
- S10 — The repository verification gates pass. Acceptance: run `pnpm verify:full`; it exits zero.

## Tasks

- T1 | S1, S2 | inline (single declaration plus the distribution boundary it must preserve) — Cipher 🔓 (Lead Orchestrator) | done | commit: 897cc96
- T2 | S3, S4 | inline (enforcement and CI read the same declaration) — Cipher 🔓 (Lead Orchestrator) | done | commit: 897cc96
- T3 | S7, S8 | inline (workspace membership also repairs the unresolved MCP dependencies) — Cipher 🔓 (Lead Orchestrator) | done | commit: 897cc96
- T4 | S5 | inline (catalog depends on the completed workspace membership) — Cipher 🔓 (Lead Orchestrator) | done | commit: ced5e3a
- T5 | S6 | inline (drift check is the only control that fails on divergence) — Cipher 🔓 (Lead Orchestrator) | done | commit: ced5e3a
- T6 | S9 | inline (refresh stays inside the authorized patch and minor scope) — Cipher 🔓 (Lead Orchestrator) | done | commit: 736e2bd
- T7 | S10 | inline (final gate over the delivered slices) — Cipher 🔓 (Lead Orchestrator) | done | commit: 736e2bd

## Log

- L1 — Authorization: the user asked to review the package manifests and the pnpm workspaces from the root, standardize the Node version with a single root declaration, and then approved the recommended plan.

````text
Nuestras dependencias están desactualizadas y nuestra versión requerida de Node parece tampoco estar estandarizada.
Quiero que revises los packas JSON y los PNPM workspaces. y están narices partiendo desde el Root
No debería haber configuración duplicada, por ejemplo, de la versión. Sólo el root package json debería controlarla.

vamos con todas estas recomendaciones
````

- L2 — Design correction before implementation: cataloguing the six distributed skill packages was rejected, because they ship as whole directories and a `catalog:` specifier resolves only inside a workspace that declares the catalog. Measured twice with a throwaway workspace: a catalog defined at the root but the package absent from `packages` produces `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC` (reproduced under pnpm 12.14.0), and the same package succeeds once listed as a member. The user accepted maintaining the catalog in destination roots; the plan still keeps the skills literal and checks drift, because the receiving project's catalog is outside this repository's guarantee and is absent for editor destinations that receive no project configuration. **Superseded by L5 (2026-12-11)**; the measurement it records still holds and is why L5 restates the destination conditions.
- L3 — Repository preparation: the release owner reports the checkout on the protected base `main` with two uncommitted modifications from an earlier, already verified change (`.opencode/opencode.jsonc`, `AGENTS.md`). That change is committed as its own unit on the new task branch; it is not part of this feature.
- L4 — Design question resolved before implementation: with `devEngines.runtime` declaring `node 24.12.0`, `onFail: error` and `runtimeOnFail: download`, pnpm 12.14.0 downloaded that runtime at install (56.33 MB) and `pnpm run <script>` executed under `v24.12.0` while the shell's `node` reported `v26.14.0`. The single declaration therefore standardizes local script execution, so enforcement keeps `onFail: error` with the download override rather than degrading to `warn`. Evidence: throwaway workspace probe under `/tmp`, removed after the measurement.
- L5 — Correction, 2026-12-11: the user requires the distributed skill packages to take their versions from the catalog and takes over the destination-side obligation. S5 and S6 were reworded and the drift check now applies one rule to all nine workspace packages; the README states the two conditions a receiving project must satisfy — catalog entries at its root and the skills listed as workspace members — because the catalog alone does not resolve for a non-member directory (measured under pnpm 12.14.0, `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`).

````text
Quería haberte dicho que incluyeras las skills y yo me iba a asegurar que el catálogo se cree correctamente en los destinos.
````

- L6 — Implementation delivered in `897cc96` — root runtime declaration with its local and CI enforcement, `mcp-servers/system-one` joined to the workspace with its own lockfile removed, the catalog introduced and the drift check wired into `pnpm verify` — and in `ced5e3a` — the six distributed skill packages resolve from the catalog, one drift rule covers all nine packages, and the adoption documentation states the receiving project's two conditions. The System One profile test was moved off the deleted lockfile onto a shipped source file, because it had used that lockfile as its "not JSON" fixture.
- L7 — Refresh delivered in `736e2bd`: Biome, Oxlint, Oxlint TSGolint, Vitest, Vite, `vitest-mock-extended` and both Model Context Protocol packages. The three major gaps stay out by decision. `@types/node 24.19.5` was rejected because installing it makes pnpm write a `minimumReleaseAgeExclude` entry that `docs/tooling.md` forbids, so the pin holds at 24.19.2 until that release ages.
- L8 — Verification at `736e2bd`: `pnpm verify:full` exited 0 — formatting clean over 429 files, lint clean, typecheck over all nine packages, drift 34 checks with 0 violations, 682 tests across eight suites and 9 end-to-end tests. Spec acceptance also observed directly: S3 produced `ERR_PNPM_UNSUPPORTED_ENGINE` in a throwaway workspace declaring an unreachable range; S6 exited 1 naming `.agents/skills/git-pr` and `vitest`; S8 completed a real `initialize` exchange returning `system-one 0.1.0`; S9 leaves only the three major gaps; and `pnpm install --frozen-lockfile` reported the lockfile up to date. Details: the commit contents named above and this Log.
- L9 — Close: 2026-12-11. Verified against S1–S10 at `736e2bd`. S10's own evidence is this Log entry because verification produces no committed artifact; the content it judged is that commit. No independent review was requested, so none ran and no verdict is claimed. Required checks: all passed. Blockers: none. Disposition: completed.
- L10 — Correction, 2026-12-11, from the critical re-review: the test count in L8 is wrong. The eight suites total 722 tests (177 + 22 + 53 + 50 + 141 + 90 + 149 + 40), not 682; 682 is the total of the seven suites that exclude System One's 40, which L8 presented as the whole. The verification itself stands — every listed suite passed — but the figure is corrected here rather than rewritten in L8. The same review found that the drift check enforced only one direction of R5: it required `catalog:` for every catalogued name, and never detected a dependency two packages declare with no catalog entry at all. That direction is now implemented and verified: a shared `yaml` declaration added to a second package produced exit 1 naming both packages.
