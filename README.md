# AICore

A reusable, agnostic **agentic orchestration core** for [OpenCode](https://opencode.ai): a primary execution runtime, a single release-manager role for Git, a skill library, shared evidence rules, and an ODD feature-document lifecycle. Another project adopts it **atomically** — one AICore revision for the complete applicable unit set — and customizes it there; the core itself stays neutral.

## Find the owner for your task

| Task                                               | Start here                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Act on a request                                   | [AGENTS.md](AGENTS.md) is the lead runtime; [.aicore/core/knowledge/agent-workflow.md](.aicore/core/knowledge/agent-workflow.md) is the single workflow router, including ODD classification and task-specific reads.                                                                           |
| Check evidence, coordination or safety obligations | [.aicore/core/knowledge/agent-rules.md](.aicore/core/knowledge/agent-rules.md); runtime authority, the verification policy and the release gates remain in [AGENTS.md](AGENTS.md) and [.aicore/core/knowledge/release.md](.aicore/core/knowledge/release.md).                                   |
| Work on a feature                                  | `odd/tasks/<YYYY-MM-DD>-<feature-name>.md`, created from [.aicore/core/odd/tasks/_template.md](.aicore/core/odd/tasks/_template.md) through `.agents/skills/odd-workflow/SKILL.md`; Specs, Tasks and Log are the single feature record.                                                         |
| Select architecture or testing definitions         | [.aicore/core/architecture/README.md](.aicore/core/architecture/README.md); [.aicore/core/architecture/testing/architecture.md](.aicore/core/architecture/testing/architecture.md) owns testing. Runtimes own procedures and gates; documentation acceptance is not implementation conformance. |
| Reuse research or read explanatory documentation   | [docs/README.md](docs/README.md) → [research catalog](docs/research/README.md). Research and history are evidence, not execution authority.                                                                                                                                                     |
| Investigate an incident                            | `.aicore/core/knowledge/diagnostics/symptoms.md`, `.aicore/core/knowledge/diagnostics/problems.md`, and the register-first procedure in `.aicore/core/knowledge/incident-handling.md`; the incident skill is `.agents/skills/incident-workflow/SKILL.md`.                                       |
| Author skills/agents or change models              | `.agents/skills/op-skill-creator/SKILL.md`, `.agents/skills/op-agent-creator/SKILL.md`, `.agents/skills/op-model/SKILL.md`.                                                                                                                                                                     |
| Prepare Git/release artifacts                      | `.agents/skills/{git-branch-name,git-commit,git-pr}/SKILL.md`; Git execution belongs to Herald 📯 (Release Manager), under the runtime gates.                                                                                                                                                   |
| Adopt or update the core                           | [Adoption guide below](#using-it-in-another-project) and `.opencode/skills/core-sync/SKILL.md`.                                                                                                                                                                                                 |

The safety policy and role-specific permissions live in [.opencode/opencode.jsonc](.opencode/opencode.jsonc): force-push, PR merge, `sudo`, system-path `rm -rf` and env-file reads are denied; the `plan` agent cannot edit. Irreversible actions remain User-Authority-Only. That project configuration is delivered to OpenCode destinations only: a Cursor destination receives no project configuration, so **its Git and GitHub permission posture is not enforced by anything this project distributes** — that remains the destination operator's own editor settings. This map locates owners rather than replacing their instructions.

## Roster

Two agents exist. Implementation, verification and closure are performed directly by the primary agent; specialist procedures live in skills, not in roles.

| Agent                         | Role                                       | Team          |
| ----------------------------- | ------------------------------------------ | ------------- |
| Cipher 🔓 (Lead Orchestrator) | Primary execution and implementation agent | cross-cutting |
| Herald 📯 (Release Manager)   | Sole Git and GitHub executor               | dev           |

Runtime specs live at `.opencode/agents/<name>.md` and reach a Cursor destination as `.cursor/agents/<name>.md` (Cipher's runtime spec is the root `AGENTS.md` by design). Each spec carries its own authority, workflow and manner: a specialist's persona-bearing manner sits in a `### Working manner` H3, and the root runtime carries its own. Persona-bearing manner sits inside the runtime that owns the role, while conduct shared by every role lives in the root. There is no separate profile tier and no persona reference line.

**Review is a skill, not a role.** `architecture-review`, `code-review`, `test-review`, `dependency-review` and `visual-review` carry the rubrics that previously belonged to specialist agents. They are loaded on demand in the monotonic fail-fast order `architecture-review` → `code-review` → `test-review` over touched surfaces only; `dependency-review` runs before installing or changing a dependency manifest or lockfile, and `visual-review` audits rendered surfaces. They grant no separate context and no permission isolation, and applying one in the authoring context is self-review. An independent review is available on explicit user request, is never a delivery prerequisite, and its absence is never a finding.

## Repository map

```
AGENTS.md                     Project-owned runtime instructions: identity, project bindings and local rules; carries no Core content
.opencode/opencode.jsonc      OpenCode V2 config: agent/model bindings, permission model, MCP servers
.agents/skills/               Shared skills: SKILL.md, references/ and scripts/ (including nested tests)
.opencode/agents/             The retained agent runtime: its authority, procedures, scope, gates, reporting and own-role manner
.opencode/skills/core-sync/   Source-local skill contract (SKILL.md); never distributed — the engine lives in cli/aicore/
cli/aicore/                    Source-local synchronization CLI and engine (TypeScript); never distributed
.aicore/core/knowledge/agent-workflow.md   Shared ODD workflow and task router
.aicore/core/knowledge/agent-contract.md   Core-owned operating contract: identity, authority, gates and reporting; injected through `instructions`
.aicore/core/knowledge/agent-rules.md      Core-owned shared rules, injected through `instructions`
.aicore/core/knowledge/debt-policy.md      Accepted-debt policy: entry format, allocation and retirement rules
docs/debt.md                  This project's own accepted-debt register
.aicore/core/knowledge/diagnostics/        Symptom catalog, known-problem register and diagnostic guidance (incident unit)
.aicore/core/knowledge/release.md          Whole-file shared release workflow; local grants live in root runtime
.aicore/core/architecture/                 Shared common/shape/implementation and testing contracts/templates/guides
.aicore/core/tooling/mcp/                  Shared MCP launcher delivered as baseline shared tooling
docs/README.md                Source-local documentation map, not a second workflow router
docs/research/                Durable research catalog, single template and domain/topic records
.aicore/core/odd/                     AICore-managed ODD templates: tasks/_template.md, features/_template.md
odd/tasks/                     Project-owned ODD change records
odd/features/                  Project-owned durable feature files
incidents/                     Project-owned incident cases and evidence, plus incidents/diagnostics/ (when formal incident work is adopted)
distribution-clearance.json   Distribution clearance registry (per-file and directory-root rows); definition in distribution-clearance.definition.md
output/                       Gitignored temporary audits, research drafts, design and test artifacts
```

## Managed content and project-owned artifacts

AICore separates what it distributes from what a project owns. Distribution is decided only by `.aicore/core/` and applies to managed resources; project-owned records are never bound, overwritten or deleted by synchronization.

| Owner          | Location                              | Contents                                                                                                                                                                       |
| -------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AICore-managed | `.aicore/core/knowledge/`             | Shared rules, workflow and release lifecycle                                                                                                                                   |
| AICore-managed | `.aicore/core/knowledge/diagnostics/` | Baseline symptom classes `S-01`–`S-07`, the problem model, its lifecycle, admission and register rules, and diagnostic guidance. Ships with the incident unit and without rows |
| AICore-managed | `.aicore/core/architecture/`          | Implementation and testing contracts, shapes and stack guides                                                                                                                  |
| AICore-managed | `.aicore/core/odd/`                   | The only ODD templates; records are created from them                                                                                                                          |
| Project-owned  | `odd/tasks/`                          | One ODD change record per change; filename `<YYYY-MM-DD>-<change-name>.md`                                                                                                     |
| Project-owned  | `odd/features/`                       | One durable feature file per capability                                                                                                                                        |
| Project-owned  | `incidents/`                          | Incident cases at `incidents/<DATE> #ID>/` with their ticket record, screenshots and validations; created by the incident workflow when adopted                                |
| Project-owned  | `incidents/diagnostics/`              | `symptoms.md` for this project's own `LOCAL:S-xx` classes and `problems.md` for its `P-NNN` rows, for both teams; created when incident work is adopted                        |
| Project-owned  | `docs/`                               | Repository technical documentation; not a substitute for ODD records                                                                                                           |

The two symptom namespaces never collide: baseline classes keep `S-xx`, and a project's own classes use `LOCAL:S-xx` in its own catalog. Diagnostic knowledge is read as the baseline plus the project catalog, so both teams match against one combined view. A register that is missing or malformed is reported, never silently read as `no_match`.

Application source layout is a project decision: AICore mandates no `apps/` or `development/` root, and its own `cli/` tree stays where it is.

## Using it in another project

The adoption instructions below are the documentation owner for this procedure; `AGENTS.md` carries only the runtime obligation and points here. The source operator runs the tool and reads its report; nothing else. Resolving an ownership collision or accepting a deletion belongs to the destination. Cleanup and Git actions retain their existing user-authorization gates.

### Existing project — atomic adoption via `core-sync`

Adoption is **atomic**: a project accepts exactly one AICore revision for its whole applicable content, never a hand-picked subset, and never a mix of revisions. Do not hand-copy individual files.

1. Start only from a destination that is already clean and saved. `core-sync` performs no cleanliness check — confirming that is an operator pre-flight. Inspect the selected revision's clearance and `.opencode/skills/core-sync/SKILL.md` first, then run `pnpm aicore sync --target <destination> --editor <opencode|cursor>` from an AICore checkout after an approved source refresh. The run creates every desired path that is absent and updates every path the inventory already owns. A destination that already holds a file at a desired path the inventory does not own is an ownership collision: the run lists the paths and asks whether to adopt them. Confirming replaces them with the Core versions and records them as Core-owned; declining writes nothing. A list longer than the configured threshold is written to `.aicore/sync-report.md` and the terminal names that path. `core-sync check` exits `0` once every desired path exists and the inventory matches. Do not treat adoption as an application build.
2. Keep the shared knowledge infrastructure. Every cleared source is delivered whole: `.aicore/core/knowledge/agent-contract.md` is the operating contract and `.aicore/core/knowledge/agent-rules.md` the shared rules, both injected through the Core configuration's `instructions` array; when the `incident` unit is installed, `.aicore/core/knowledge/incident-handling.md` joins that array on OpenCode and `.cursor/rules/incident-handling.mdc` on Cursor. The workflow and release owners, the ODD templates, the architecture tree and the shared skills are whole files too, and the diagnostic catalogs travel whole with the incident unit. The clearance registry (`distribution-clearance.json`, format defined in `distribution-clearance.definition.md`) declares the cleared set and the distribution unit each record belongs to. The one merge exception is `.opencode/opencode.jsonc`, whose source top-level keys win while destination-only keys and MCP servers survive; its `instructions` list keeps only cleared paths the run delivers, so a path left out by unit selection or `exclude:` is removed on merge. `AGENTS.md` is the destination's own file and is never delivered: its project identity, bindings and local records live there. Debt and escalation are the destination's own registers at the paths its instructions declare, while `.aicore/core/knowledge/debt-policy.md` owns the debt format and `.aicore/core/knowledge/escalation-policy.md`, which ships with the `incident` unit, owns the escalation contract and rules.

   An inventory that still owns a path the distribution no longer contains is retired on the next run, and the deletion is offered before it happens. A renamed source is retired and created by the same run; a file already occupying the new path is a collision and follows the same adoption question. See [A source that moved or disappeared](#a-source-that-moved-or-disappeared).
3. Select architecture through `.aicore/core/architecture/README.md`: common contract, applicable shape(s), implementation guide, then `.aicore/core/architecture/testing/architecture.md` and its testing guide. A destination never edits a distributed architecture file: if its stack differs, it adds a destination-owned guide copied from `.aicore/core/architecture/implementation/stacks/_template.md` for implementation mappings or `.aicore/core/architecture/testing/stacks/_template.md` for testing mappings, and obtains the applicable review. Do not replace mandatory bytes.
4. Adopt the shared tooling standards. Synchronization delivers `.aicore/core/tooling/` but configures nothing: a synchronized project that has not adopted them has no root `.editorconfig` and no project configuration extending the canonical files. Follow `.aicore/core/tooling/README.md` → `## Before you configure a project` and its adoption procedure, and record the outcome in the project's own documentation. Synchronization reporting `current` is not evidence of adoption.
5. Substitute your real tooling only in destination-owned files or destination configuration. Do not edit a distributed file: the next synchronization replaces it. The core ships neutral on purpose. The `.aicore/core/architecture/` directory root clears current and future nested files subject to cache exclusions; test documents live only under `.aicore/core/architecture/testing/`. Architecture ships byte-for-byte whole-file, so a destination edit to a distributed architecture file is replaced by the next write. This source update does not perform or claim destination migration.
6. Recurring updates run from an AICore checkout, after an approved refresh of the protected upstream tip, using the `aicore` CLI at the checkout root:

   ```bash
   pnpm aicore apply \
     --source <source-dir> --destination <destination-dir> \
     --bindings <bindings-file>
   pnpm aicore check \
     --source <source-dir> --destination <destination-dir> \
     --bindings <bindings-file>
   ```

   `apply` copies every desired file; `check` verifies that every desired path is present and that the inventory still matches the desired set, exiting `0` only when current. Neither compares distributed content: a destination edit to a distributed file is simply replaced by the next `apply`.

   Add `--unit <unit>` — repeatable — to any of these commands to choose which part of the distribution the destination receives:

   ```bash
   # Development content only, chosen at enrollment and kept by later runs.
   pnpm aicore sync --target <destination> --editor opencode --unit development
   ```

**Editor targets.** The shared content reaches either editor identically: the same skills (`.agents/skills/<name>/`, a root both editors discover natively), the same shared contract and rules (`.aicore/core/knowledge/agent-contract.md`, `agent-rules.md`) and the same shared documents, copied whole. OpenCode loads that contract and those rules through the `instructions` list in its configuration, joined by `.aicore/core/knowledge/incident-handling.md` when the incident unit is installed; a Cursor destination receives the contract and rules as `.cursor/rules/agent-contract.mdc` and `.cursor/rules/agent-rules.mdc`, joined by `.cursor/rules/incident-handling.mdc` when the incident unit is installed, written by the run from the single canonical files and marked always-applied, because Cursor loads a rule's own text and never a file a rule points at. The agents are delivered to each editor's own agent directory — `.opencode/agents/` for OpenCode and `.cursor/agents/` for Cursor — and the project configuration is delivered to `.opencode/opencode.jsonc` for OpenCode only. **A Cursor destination therefore receives no project configuration, and its Git and GitHub permission posture is not enforced by anything this project distributes** — Herald 📯 (Release Manager)'s Git/GitHub exclusivity remains a workflow contract, not a Cursor-enforced permission model. Choose the editor when enrolling (`pnpm aicore sync --target <destination> --editor opencode|cursor`); the enrollment records it, and a destination's editor is fixed, so changing it is a destination-owned migration rather than a synchronization.

**Ownership on sync.** Every distributed file is exclusively Core-owned and copied whole: the destination's bytes are replaced by the source's. No managed region, no partial merge and no local edit survives a write to a distributed path. The one documented exception is `.opencode/opencode.jsonc`, delivered by top-level key merge: source keys win, destination-only keys survive, and `mcp` merges by server name so extra destination MCP servers persist while a same-named server is source-wins. A path the inventory does not own is a project file and is never adopted, overwritten or deleted without explicit confirmation; a desired path that already exists outside the inventory asks for that confirmation.

**Retired managed files.** A path the distribution no longer contains is a planned deletion. The run prints the exact list and asks; declining stops the run with every file and the inventory unchanged, and a run without a terminal deletes nothing and reports the paths. No file the inventory does not own is ever deleted.

**Distribution units.** Every cleared record declares one unit, and a record without one is refused as malformed input: `baseline`, `development` or `incident`. The baseline — the contract, the rules, the workflow owner, the debt policy and the shared tooling — always travels, because it is what an enrolled destination needs to run. `development` carries the development lifecycle: the ODD templates, the architecture tree, the review, Git and pull-request procedure, and the development skills. `incident` carries the incident handling rules, the incident skill, the diagnostic catalogs and the escalation policy.

A destination chooses the optional units with the repeatable `--unit` on `sync`, `apply` or `init`; naming none keeps the selection its inventory records, and an inventory that records none receives both, so an installation made before units existed keeps its behaviour. The choice is recorded with the installation as `units: [development]` in `.aicore/core.yaml`, and `check` reports the units it verified — `current (units: baseline, development)`. A run that narrows an existing installation plans the exact paths the removed unit leaves and deletes them only on confirmation, exactly as an opt-out does. Choosing `development` alone is the supported independent distribution: no baseline document or development document names an incident-unit resource, and a development-only destination receives zero incident mentions, including no incident instruction in its `.opencode/opencode.jsonc` and no incident rule under `.cursor/rules/`. Choosing `incident` without `development` is permitted by the engine but is not a supported combination, because the baseline documents and workflow route development work to development skills an incident-only selection does not carry.

**Durable opt-outs.** A destination lists unwanted cleared sources under `exclude:` in its `.aicore/core.yaml`. Excluded sources are never delivered. A file the destination already received and then excluded leaves the desired distribution: the next run offers it for deletion and removes it only when the operator confirms, and declining leaves every file and the inventory unchanged. `AGENTS.md`, `.opencode/opencode.jsonc` and the shared tooling root `.aicore/core/tooling/` are the destination's baseline and cannot be excluded.

**Secrets (OpenCode only).** The shipped Context7 header uses `{file:../.secrets/context7-api-key}` (relative to `.opencode/`, so the project's own `.secrets/`). OpenCode enrollment creates `.secrets/` when missing, an empty `context7-api-key` placeholder when missing, and an effective `.gitignore` rule `.secrets/`; it never copies credential contents from the source. Cursor enrollment creates none of those.

**MCP that ships.** The distributed OpenCode configuration registers `chrome-devtools`, `memories`, `qmd`, `context7`, `astgrep`, and `semgrep`. Every local registration names the program and its arguments only, never a platform shell prefix — `npx`, `uvx` or `node`, with `chrome-devtools` and `memories` launched through `fnm exec --using=24.24.0 node --input-type=module -e {file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs} -- …` and the shared launcher that runs npm's `npx-cli.js` from the selected Node installation — because a shell prefix exists on one platform only; `docs/tooling.md` → `## Launch and privacy boundaries` owns the rule and the failure a `cmd /c` prefix produces. A machine that runs those two servers needs `fnm` on `PATH`, Node.js `24.24.0` already installed through `fnm`, and network access on first use while `npx` downloads its packages; the prefix is fixed and never auto-detected, and the launcher only chooses npm's path for Windows or Linux because `fnm exec` cannot spawn the Windows `.cmd` shim. The launcher ships under `.aicore/core/tooling/mcp/` as baseline shared tooling to every destination; OpenCode resolves the `{file:../…}` reference relative to `.opencode/opencode.jsonc`, so it works from the checkout root and from subdirectories. A destination that needs another version manager substitutes the leading launcher in both commands in its own distribution source, for example `["mise", "exec", "node@24.24.0", "--", "npx", …]`, because synchronization replaces both same-named servers by name. A corrected registration reaches an already-enrolled destination on its next synchronization, because `mcp` merges by server name and a same-named server is source-wins. `astgrep` launches the official experimental MCP via `uvx` from a pinned git revision and still needs the Rust `ast-grep` CLI on `PATH`. `semgrep` launches the official `semgrep mcp` subcommand via `uvx` from pinned `semgrep==1.182.1`; the analysis engine remains Python. Neither launcher names `.opencode/tooling/`. The shipped `qmd` registration is disabled, and its `--index` argument is retargeted to the destination project name during merge, so an existing destination QMD entry is replaced on synchronization. Cursor enrollment ships no MCP configuration.

**Cursor limitations.** Agents land at `.cursor/agents/`; skills stay at `.agents/skills/`; `AGENTS.md`, when the project writes one, loads. The Core contract and rules, and the incident handling rules when the incident unit is installed, reach a Cursor project as always-applied rules under `.cursor/rules/`, which its editor and its CLI both load, not through an OpenCode `instructions` list. No Cursor MCP file or permission model is shipped.

**Bootstrap.** From an AICore checkout, run `pnpm aicore sync --target <destination> --editor <opencode|cursor>`. A destination that already holds a file at a path the distribution wants is an ownership collision: the run asks whether to adopt it; confirming replaces it and records the inventory, declining writes nothing. `check` reports `current` once every desired path exists and the inventory matches. Recurring updates use the same command, or `apply`/`init` with explicit roots.

### A source that moved or disappeared

A cleared source can be renamed, moved or withdrawn upstream. Synchronization does not migrate: it compares the desired distribution with the inventory, so the old path leaves the desired set and the new path enters it in the same run. The old path is a planned deletion — offered with its exact path and deleted only if the operator confirms — and the new path is created. Nothing is inferred from history and no previous content is reconstructed.

A destination that still holds a file at the new path, outside the inventory, is an ownership collision and asks for adoption; confirming replaces it, declining writes nothing.

When a distributed file carries content the destination still needs, copy it into a project-owned file before accepting the deletion. The tool never decides that for you, and it never deletes a path the inventory does not own.

### Synced surfaces carry no local version

A synced surface carries no destination-local version field, in the root runtime or in an agent definition. A destination records its own changes in its Git history and its feature document `## Log`. A synchronization never resets or advances a version field, because no version field exists.

### Distributed skill packages resolve their versions from the workspace catalog

The skill packages under `.agents/skills/` reference shared dependency versions as `catalog:` instead of restating them, and they carry no runtime floor of their own: the supported Node.js version is declared once, in the core's root manifest. A destination that installs them therefore declares the same catalog entries in a `catalog` block in its root `pnpm-workspace.yaml`, lists the skill directories in that file's `packages`, and states the runtime it supports in its own root manifest. Declaring the catalog alone is not enough: a directory that is not a workspace member cannot resolve a catalog entry, and the install fails with `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`.

The core's own verification fails when a package restates a catalogued version, so a divergence between a catalog and a skill manifest is caught before publication rather than in the destination.

A destination's **active runtime** carries destination-only identity: its `AGENTS.md` names the destination project and holds its own context, with no AICore identity, repository, management-tool, reuse-guide, provenance or lineage reference. The adopter's `.aicore/core.yaml` bindings record which paths the destination manages; they are not a record of a source revision.

### Root document layout

The root instruction document `AGENTS.md` belongs to the destination. It is never distributed, never rewritten, and carries no Core region:

```markdown
# <project identity>

<the project's own instructions, bindings and records>
```

The file is the destination's runtime: its title, its project bindings and its local rules. Core content reaches the agent through the injected contract and rules — the `instructions` array for OpenCode, the always-applied `.cursor/rules/` files for a Cursor project — never through this file. Synchronization leaves `AGENTS.md` byte-for-byte untouched because it is not a distributed path.

A destination's own identity — project name, systems, approvers, registers — lives here or in its own files. No AICore identity, repository, provenance or lineage reference belongs in it. There is nothing to reconcile: no shared section, no pending list and no blocker to maintain.

### Neutral core and source-owned state

Each destination records its managed paths in its own `.aicore/core.yaml` inventory. A blocked run leaves exactly one transient file, `.aicore/sync-report.md`, which sits outside the inventory and outside every managed path. AICore keeps no adopter registry and no cross-destination verification checker — destination state is destination-owned. Every other shipped AICore surface stays neutral and names no adopter (gitignored temporal output is not shipped).

Substitute real tooling only in destination-owned project extensions or destination configuration. Do not edit protected mandatory text to retokenize it: the core ships neutral on purpose, and a local grant never creates authority forbidden by core.

The shared infrastructure an agent references is the layout in [Repository map](#repository-map). A destination receives the baseline and whichever selectable units it installs; `incidents/` and `incidents/diagnostics/` are project-owned and exist only when the destination adopts formal incident work.

The `incident-workflow` skill, delivered with the incident unit, scaffolds a per-ticket working analysis and collapses it to one ticket record at close; a destination adapts its template paths and validator to its own project, as it does for any destination-owned path.

### New project — start from this repository

Clone AICore, then remove only source-local state so the fresh project starts clean: `output/`, `docs/research/`, `docs/README.md` (remove or rewrite as the destination's own documentation map), `docs/debt.md` and any other project-owned register, AICore's git history, and the content of project-owned files such as `AGENTS.md`. ODD feature documents in `odd/tasks/` are the active record. Keep the distributed Core files intact. Customize your own `AGENTS.md` and your own configuration to your stack, and add destination-owned architecture guides as [.aicore/core/architecture/README.md](.aicore/core/architecture/README.md) directs rather than editing a distributed architecture document. Do not treat the clone as enrolled: future `core-sync apply` or `core-sync check` runs require an authorized enrollment first — `core-sync init` from a **separate** AICore source checkout at the selected revision. Never run core-sync with an overlapping source and destination root, and never assemble the destination's `.aicore/core.yaml` by hand; the enrollment writes the inventory.

## Development

- **Environment** — the repository root carries no Python project. The workspace needs Node ≥ 24 and `pnpm` (pinned to `pnpm@12.14.0` by the root `package.json`): the synchronization CLI under `cli/aicore/` is TypeScript and runs through `pnpm --dir cli/aicore …`, and every first-party test suite runs under Vitest from the package that owns it.
- **MCP tooling** — [Portable setup](docs/tooling.md) provisions the two explicitly permitted, separately locked Python tooling environments and documents the `npx` servers. They are the repository's only Python environments.
- **Tests** — the reviewed whole-suite command is `pnpm --dir cli/aicore test`. The implementing agent runs it for its own slice; an independent review of the evidence is available on request and is never a delivery prerequisite. This page is not execution authorization or a test result. Scope is the TypeScript suites that own their own behavior: `pnpm --dir cli/aicore test` and `test:e2e` for the synchronization CLI, and the migrated skills' Vitest suites in `.agents/skills/<skill>/tests/{unit,integration,e2e}` with shared fixtures, each skill carrying its own strict `tsconfig.json` checked by `pnpm typecheck`. The repository root keeps no test package of its own.
- **Authoring** — use the `op-skill-creator` and `op-agent-creator` skills to scaffold skills/agents, and `op-model` to change agent models deterministically.
- **Config changes** — the OpenCode TUI must be restarted after any `.opencode/opencode.jsonc` permission change; active sessions do not reload it. AICore's `.opencode/opencode.jsonc` targets the OpenCode V2 config definition, which is the project's only OpenCode configuration.
- **Workflow and runtime changes** — read `.aicore/core/knowledge/agent-workflow.md` before acting; it owns classification, feature timing and the task router, with shared-resource rules in `.aicore/core/knowledge/agent-rules.md`. Synced surfaces carry no local version marker; see [Synced surfaces carry no local version](#synced-surfaces-carry-no-local-version). Restart OpenCode after accepting runtime or skill changes; the active session does not hot-reload them.
- **Source-authoring acceptance.** A shared payload is authored by this repository, so its authoring gates live here rather than in the distributed content. An instruction rewrite (runtime specs, shared rules, skill or workflow instructions) is accepted only with identified original and candidate inputs and a complete accounting of valid original obligations: each is retained, translated, or retired with a justified, authority-grounded rationale, and superseded wording is never imported as precedent. A rewrite candidate names no destination-specific runner or interpreter, dependency pin, or mandated local policy value; destination bindings stay project-owned, and core-owned implementation tooling or clearly labeled reference examples must be distinguishable from them.

## Notes

- Agent specs live in `.opencode/agents/` and reach a Cursor destination at `.cursor/agents/`; shared skills live in `.agents/skills/`, the editor-neutral skills root that OpenCode and Cursor both discover (each skill's frontmatter still declares `compatibility: opencode`); feature documents live in `odd/tasks/`. Source-local saved research is mapped by `docs/README.md` unless that map is removed or rewritten as the destination's own documentation map.
- `output/` is gitignored — it holds temporal artifacts (audit reports, research briefs, design briefs/audits); agents create it on first write.
- Skill `git-commit` generates conventional commit messages in memory without writing a file; `git-pr` writes the delivery's single living `pr-publication.json` and rendered `pr-body.md` inside a work-specific preparation directory under gitignored `output/` (with in-memory local checking and persistence verification) and, with `git-branch-name`, assumes git + pnpm and the GitHub CLI (`gh`) — the dev-team defaults.
- Each destination's adopted content is bound by its own `.aicore/core.yaml`: it maps each source file to its destination paths. The bindings are destination-owned state — AICore keeps no adopter registry.
- This project uses `memories` for optional cross-session recall. QMD is configured but disabled; its machine-local index is stale after the shared-rules rename and a query previously failed to load a model. Native search and source reads are the default. Neither service is storage of record: durable knowledge belongs in repository surfaces, never memory-only.
