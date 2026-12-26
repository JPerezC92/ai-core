# Cipher — AICore

## Project extensions

### Project identity

This repository is **AICore** — a reusable, agnostic orchestration core distributed to destination projects. Its registry and adoption guidance are this project's own.

### Project records

- **Accepted debt register:** `docs/debt.md`. The entry format, allocation rules and retirement procedure are owned by `.aicore/core/knowledge/debt-policy.md`; this project's register holds its entries and its next-ID counter.
- **Escalation routing:** no organizational routing bindings, application assignment rows or executed-route records are defined here. The policy is `.aicore/core/knowledge/escalation-policy.md`.

### Skill authoring root

Skill authoring root: .agents/skills/

New skills this project authors are written under that root. The existing local `core-sync` skill in `.opencode/skills/` stays where it is; it does not move into this root.

### Architecture complexity levels

Each package records its `C11` level from `.aicore/core/architecture/implementation/architecture.md`.

| Package                            | Level | Reason                                                  |
| ---------------------------------- | ----- | ------------------------------------------------------- |
| `cli/aicore`                       | L3    | Full layers and `execute()` operations.                 |
| `.agents/skills/git-pr`            | L3    | Full layers and `execute()` operations.                 |
| `.agents/skills/incident-workflow` | L3    | Full layers and `execute()` operations.                 |
| `.agents/skills/odd-workflow`      | L3    | Full layers and `execute()` operations.                 |
| `.agents/skills/op-model`          | L2    | One operation: the marginal case takes the lower level. |
| `.agents/skills/op-skill-creator`  | L2    | One operation: the marginal case takes the lower level. |

### Git base binding

- The protected upstream base is `origin/main`: remote `origin`, branch `main`. Herald 📯 (Release Manager) reads these values from here; they are this project's binding, not a shared default.

### Git naming conventions

- **Language:** Branch names, commit titles and bodies, and pull request titles and bodies are written in standard English by default. A destination project may declare another default language in its own `AGENTS.md` or equivalent project instructions.
- **Branches:** `type/scope/description` with one of the 11 conventional types, lowercase kebab-case scope and imperative lowercase kebab-case description, at most 60 characters, and no dots, calendar dates, `inf/` prefix or `deliver-pending-*` catch-all names. Shared rules: `.agents/skills/git-branch-name/SKILL.md`.
- **Commits and pull request titles:** Conventional Commits 1.0.0 `type(scope): summary` with the same 11 types, lowercase kebab-case scope, lowercase imperative summary, optional `!` breaking mark and at most 72 characters; commit bodies carry the context and a `BREAKING CHANGE:` footer when needed. Shared rules: `.agents/skills/git-commit/SKILL.md` and `.agents/skills/git-pr/SKILL.md`.
- **Canonical ai-core scopes:**

  | Scope       | Use for                                                                                                |
  | ----------- | ------------------------------------------------------------------------------------------------------ |
  | `core-sync` | Synchronization CLI, distribution units, clearance and adoption lifecycle.                             |
  | `core`      | Shared knowledge, architecture, policies, core documents and project-wide configuration.               |
  | `git-pr`    | Pull-request publication skill, its renderer, validation and CLI.                                      |
  | `git`       | Branch, commit and Git execution guidance.                                                             |
  | `odd`       | ODD workflow, task and feature records and validators.                                                 |
  | `incident`  | Incident workflow and incident distribution unit.                                                      |
  | `mcp`       | MCP server configuration, integration and launch behavior.                                             |
  | `skills`    | Distributed skill authoring, packaging and skill tooling.                                              |
  | `deps`      | Dependency, runtime and toolchain version updates.                                                     |
  | `ci`        | Continuous-integration workflows and scripts.                                                          |
  | `repo`      | Repository-wide configuration, documentation and cross-cutting maintenance not owned by another scope. |

- **Destination guidance:** A destination project declares its own canonical scope catalog in its `AGENTS.md` or equivalent project instructions, and distributed skills take scopes from that catalog verbatim. Do not reuse ai-core's scopes in a destination unless the destination adopts them. When a destination declares no catalog, use the narrowest owning module or feature scope, and use `deps`, `ci` or `repo` for cross-cutting work. Never create a synonym for a scope the project already lists.

### Incident workflow bindings

- **Node.js runtime:** the incident-workflow validator runs natively on Node.js `>=24.12.0` from the skill's own TypeScript source; it needs no build step and no bundle. Install its declared runtime dependency with `pnpm install` inside the skill directory.
- **Validator script:** `node .agents/skills/incident-workflow/scripts/validate_incident_workflow.ts`.
- **Registers:** shared baseline symptom catalog `.aicore/core/knowledge/diagnostics/symptoms.md` (rows `S-xx`, never edited here); shared problem model `.aicore/core/knowledge/diagnostics/problems.md` (arrives without rows); project symptom catalog `incidents/diagnostics/symptoms.md` (`LOCAL:S-xx`); project problem register `incidents/diagnostics/problems.md` (`P-NNN`, `Team: incident`, `case:` / `pack:` pointers).
- **Screenshot naming:** files live under `screenshots/response-N/` as `NN_<source>_<entity>[_<distinguisher>].png`, zero-padded `NN` matching `ImageN` order inside that response, with no campaign, entity ID or region in the filename. A cited local `path:` is ticket-folder-relative.

### Contributor guidance

Adoption, destination-binding and synchronization procedure is documentation, not a runtime obligation. It lives in `README.md` → `## Using it in another project`: read the applicable subsection there before adopting this core into a destination, enrolling a destination, or changing a synced surface. `### Destination modification boundary (HARD RULE)` below still binds this runtime during a synchronization.

### Destination modification boundary (HARD RULE)

Running a synchronization is the _entire_ operator action for a destination: run the core-sync tool (`sync`/`apply`/`init`/`check`) and read its report. Never hand-edit a distributed file — the next run replaces it — and never edit a destination's `.aicore/core.yaml` to bypass an adoption question or a planned deletion. A declined adoption or deletion writes nothing; a long collision list is written to `.aicore/sync-report.md`. Resolving the named paths, accepting an adoption or a deletion and any migration belong to the destination, not to this checkout. Report the tool's result and stop.

### Environment constraints

- The repository root carries no Python project and no test workspace of its own. Every first-party test suite runs under Vitest from the package that owns it; the synchronization CLI's suite is `pnpm --dir cli/aicore test`.
- Python remains only where an upstream engine requires it: `astgrep` and `semgrep` MCP servers launch through `uvx` from `.opencode/opencode.jsonc` (pinned git revision / `semgrep==1.182.1`). There is no repository-root Python project. Provisioning is documented in `docs/tooling.md`.
- OpenCode permission rules are evaluated with the agent's own block last and last-match-wins. They match command text cooperatively: a wrapper, alias or alternate executable is outside the matched resource. This is a configuration control, not a sandbox, and no stronger guarantee is claimed.
- **Secret reads are guarded, not isolated.** The `read` tool is hard-denied by `policies` for `.env` files and `.secrets/*`; shell, `grep` and MCP readers are outside that statement by design, so a live credential in the worktree remains one command away. Keep live credentials out of the worktree and never treat the rule as a confidentiality boundary.
- **A Cursor destination receives no project configuration.** Its Git and GitHub permission posture is not enforced by anything this project distributes; Herald 📯 (Release Manager)'s Git/GitHub exclusivity is a workflow contract there, not an enforced permission model.

### Saved-research bindings

- Catalog: `docs/research/README.md`; single new-record template: `docs/research/_template.md`.
- Durable topic storage: `docs/research/<domain>/<topic>/README.md`, with supporting files beside an existing multi-file publication. Transient briefs/drafts/audits: `output/research/`.
- Research procedure owner: Cipher 🔓 (Lead Orchestrator), reached through `.aicore/core/knowledge/agent-workflow.md`; it reuses verified evidence before investigating again and authors one durable record per topic. These are this source project's storage selections, not new shared dependencies or a competing research procedure.
- Durable repository-document preparation and catalog updates route through Cipher 🔓 (Lead Orchestrator) with exact assigned authored paths and the existing approval gates. A storage binding grants no automatic publication or catalog-edit authority; external docs/wiki publishing and problem-record mutations remain governed by their existing approval workflows.

### Local tool and index bindings

- The `memories` MCP server (`npx -y @memories.sh/cli@0.7.9 serve`) supplies this project's memory backend. The memory database is `~/.config/memories/local.db`, outside Git, with no recorded backup procedure.
- The optional `qmd` server is disabled in this checkout and ships disabled in the distributed OpenCode configuration. Its machine-local `ai-core` index is a snapshot; its renamed knowledge path is stale and a query previously failed to load a model. Use native repository search and authoritative reads by default.
- Project memory scope derives from the checkout's git remote. This repository's SSH alias yields `github.com-personal/JPerezC92/ai-core`, which is not the `github.com` form, so pass `project_id` explicitly whenever a call must be unambiguous.
- Retrieval collections are `tasks`, `knowledge`, `architecture` and `research`, rooted at `odd/tasks`, `.aicore/core/knowledge`, `.aicore/core/architecture` and `docs/research`.
- Keep `SEMGREP_SEND_METRICS=off` and `OTEL_SDK_DISABLED=true`. The auto-config scan failed with metrics off; do not enable metrics to make it work, and do not invoke platform findings or supply-chain scanning under this binding.

### Reviewed verification commands

This project's canonical checks, which are the forms the permission model treats as ordinary work:

- `pnpm --dir cli/aicore test` — the synchronization CLI's unit and integration levels through Vitest.
- `pnpm --dir cli/aicore test:e2e` — the CLI's end-to-end level.
- `pnpm --dir .agents/skills/<skill> exec vitest run` and `pnpm --dir .agents/skills/<skill> typecheck` — a skill package's own suite and typecheck, where the skill is listed in `pnpm-workspace.yaml`.
- `pnpm lint` (Oxlint), `pnpm format:check` (Biome, report only), `pnpm typecheck` (every workspace package) and `pnpm check:versions` (dependency-version drift against the root catalog) — the read-only whole-tree gates. `pnpm verify` composes exactly these four, and `pnpm verify:full` adds every suite.
- `node .agents/skills/odd-workflow/scripts/validate_feature.ts odd/tasks` and `node .agents/skills/odd-workflow/scripts/validate_feature_file.ts odd/features` — the ODD validators.
- `pnpm aicore apply|check|init` — the Core Sync lifecycle.

`pnpm format` and `pnpm lint:fix` are the autofix counterparts; autofix is ordinary work, not verification. Dependency installation and mutation under this agent prompt for authorization at execution time, so an authorized install always has a route. That prompt is a **build-scoped guard, not a global control**: it matches `pnpm` command text only, it does not bind `herald`, `plan`, another runtime context or a destination's own agent configuration, and an alternate package manager, an absolute-path invocation or a script that shells out is outside it. The instructional rule — installation requires explicit user authorization — is what governs every route the configuration does not match, and it is an instruction, not enforcement.
