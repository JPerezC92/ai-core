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
| Investigate an incident                            | `.aicore/core/knowledge/diagnostics/symptoms.md`, `.aicore/core/knowledge/diagnostics/problems.md`, and the register-first procedure in `.aicore/core/knowledge/agent-rules.md`; the incident skill is `.agents/skills/incident-workflow/SKILL.md`.                                             |
| Author skills/agents or change models              | `.agents/skills/op-skill-creator/SKILL.md`, `.agents/skills/op-agent-creator/SKILL.md`, `.agents/skills/op-model/SKILL.md`.                                                                                                                                                                     |
| Prepare Git/release artifacts                      | `.agents/skills/{git-branch-name,git-commit,git-pr,git-pr-workflow}/SKILL.md`; Git execution belongs to Herald 📯 (Release Manager), under the runtime gates.                                                                                                                                   |
| Adopt or update the core                           | [Adoption guide below](#using-it-in-another-project) and `.opencode/skills/core-sync/SKILL.md`.                                                                                                                                                                                                 |

The safety policy and role-specific permissions live in [.opencode/opencode.jsonc](.opencode/opencode.jsonc): force-push, PR merge, `sudo`, system-path `rm -rf` and env-file reads are denied; the `plan` agent cannot edit. Irreversible actions remain User-Authority-Only. That project configuration is delivered to OpenCode destinations only: a Cursor destination receives no project configuration, so **its Git and GitHub permission posture is not enforced by anything this project distributes** — that remains the destination operator's own editor settings. This map locates owners rather than replacing their instructions.

## Roster

Two agents exist. Implementation, verification and closure are performed directly by the primary agent; specialist procedures live in skills, not in roles.

| Agent                         | Role                                       | Team          |
| ----------------------------- | ------------------------------------------ | ------------- |
| Cipher 🔓 (Lead Orchestrator) | Primary execution and implementation agent | cross-cutting |
| Herald 📯 (Release Manager)   | Sole Git and GitHub executor               | dev           |

Runtime specs live at `.opencode/agents/<name>.md` and reach a Cursor destination as `.cursor/agents/<name>.md` (Cipher's runtime spec is the root `AGENTS.md` by design). Each spec carries its own authority, workflow and manner: specialists in a `#### Working manner` H4, the root in `#### Voice and working manner`. Persona-bearing manner sits inside the runtime that owns the role, while conduct shared by every role lives in the root. There is no separate profile tier and no persona reference line.

**Review is a skill, not a role.** `code-review`, `dependency-review` and `visual-review` carry the rubrics that previously belonged to specialist agents. They are loaded on demand, they grant no separate context and no permission isolation, and applying one in the authoring context is self-review. An independent review is available on explicit user request, is never a delivery prerequisite, and its absence is never a finding.

## Repository map

```
AGENTS.md                     Lead runtime: mandatory core + source-project bindings; adoption guidance lives in this README
.opencode/opencode.jsonc      OpenCode V2 config: agent/model bindings, permission model, MCP servers
.agents/skills/               Shared skills: SKILL.md, references/ and scripts/ (including nested tests)
.opencode/agents/             The retained agent runtime: its authority, procedures, scope, gates, reporting and own-role manner
.opencode/skills/core-sync/   Source-local skill contract (SKILL.md); never distributed — the engine lives in cli/aicore/
cli/aicore/                    Source-local synchronization CLI and engine (TypeScript); never distributed
.aicore/core/knowledge/agent-workflow.md   Shared ODD workflow and task router
.aicore/core/knowledge/agent-rules.md        Shared rules; source-side extensions stay project-owned
.aicore/core/knowledge/debt.md             Accepted-debt register: shared frame, project-owned filed entries
.aicore/core/knowledge/diagnostics/        Symptom catalog, known-problem register and diagnostic guidance
.aicore/core/knowledge/release.md          Whole-file shared release workflow; local grants live in root runtime
.aicore/core/architecture/                 Shared common/shape/implementation and testing contracts/templates/guides
docs/README.md                Source-local documentation map, not a second workflow router
docs/research/                Durable research catalog, single template and domain/topic records
.aicore/core/odd/                     AICore-managed ODD templates: tasks/_template.md, features/_template.md
odd/tasks/                     Project-owned ODD change records
odd/features/                  Project-owned durable feature files
incidents/                     Project-owned incident cases and evidence, plus incidents/diagnostics/
distribution-clearance.json   Distribution clearance registry (per-file and directory-root rows); definition in distribution-clearance.definition.md
output/                       Gitignored temporary audits, research drafts, design and test artifacts
```

## Managed content and project-owned artifacts

AICore separates what it distributes from what a project owns. Distribution is decided only by `.aicore/core/` and applies to managed resources; project-owned records are never bound, overwritten or deleted by synchronization.

| Owner          | Location                              | Contents                                                                                                                                            |
| -------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| AICore-managed | `.aicore/core/knowledge/`             | Shared rules, workflow and release lifecycle                                                                                                        |
| AICore-managed | `.aicore/core/knowledge/diagnostics/` | Baseline symptom classes `S-01`–`S-07`, the problem model, its lifecycle, admission and register rules, and diagnostic guidance. Ships without rows |
| AICore-managed | `.aicore/core/architecture/`          | Implementation and testing contracts, shapes and stack guides                                                                                       |
| AICore-managed | `.aicore/core/odd/`                   | The only ODD templates; records are created from them                                                                                               |
| Project-owned  | `odd/tasks/`                          | One ODD change record per change; filename `<YYYY-MM-DD>-<change-name>.md`                                                                          |
| Project-owned  | `odd/features/`                       | One durable feature file per capability                                                                                                             |
| Project-owned  | `incidents/`                          | Incident cases at `incidents/<DATE> #ID>/` with their ticket record, screenshots and validations                                                    |
| Project-owned  | `incidents/diagnostics/`              | `symptoms.md` for this project's own `LOCAL:S-xx` classes and `problems.md` for its `P-NNN` rows, for both teams                                    |
| Project-owned  | `docs/`                               | Repository technical documentation; not a substitute for ODD records                                                                                |

The two symptom namespaces never collide: baseline classes keep `S-xx`, and a project's own classes use `LOCAL:S-xx` in its own catalog. Diagnostic knowledge is read as the baseline plus the project catalog, so both teams match against one combined view. A register that is missing or malformed is reported, never silently read as `no_match`.

Application source layout is a project decision: AICore mandates no `apps/` or `development/` root, and its own `cli/` and `mcp-servers/` trees stay where they are.

## Using it in another project

The adoption instructions below are the documentation owner for this procedure; `AGENTS.md` carries only the runtime obligation and points here. The source operator must obey [AGENTS.md → Destination modification boundary](AGENTS.md#destination-modification-boundary-hard-rule): synchronization and report reading only. Destination reconciliation, `pending` and blocker mutations belong to the destination's agents; the instructions below do not authorize the source operator to perform them. Cleanup and Git actions retain their existing user-authorization gates.

### Existing project — atomic adoption via `core-sync`

Adoption is **atomic**: a project accepts exactly one AICore revision for its whole applicable content, never a hand-picked subset, and never a mix of revisions. Do not hand-copy individual files.

1. Start only from a destination that is already clean and saved. `core-sync` performs no cleanliness check — confirming the destination is clean and saved is an operator pre-flight. Run `core-sync init --bind-cleared` from an AICore checkout after an approved source refresh. Inspect the selected revision's clearance and every applicable target precondition in `.opencode/skills/core-sync/SKILL.md` first — existing merge targets and raw-target parent requirements remain binding, and markerless or new region paths require enrollment before they can sync. It enrolls the **complete applicable unit set** at one AICore revision using the cleared modes: each file's `core` region gets the source core, and the file's previous body moves into the destination-owned `project` region. Review every `.aicore/reconciliation/` report under the core-wins rule, resolve the destination-root reconciliation blocker, and clear `pending`; `core-sync check` must exit `0` before the enrollment is accepted. Do not treat enrollment as an application build.
2. Keep the shared knowledge infrastructure. Copying follows each unit's cleared mode: a region-mode source delivers its `core` region while the destination's `project` bytes are preserved, a raw source is copied whole, and a merge source replaces the source-owned top-level keys (the `mcp` key alone merging by server name, core-wins on a same-named server while destination-only MCP servers survive). The clearance registry (`distribution-clearance.json`, format defined in `distribution-clearance.definition.md`) declares the cleared set. Shared rules ship from `.aicore/core/knowledge/agent-rules.md`, with source-side extensions staying project. The workflow entry `.aicore/core/knowledge/agent-workflow.md` and release workflow `.aicore/core/knowledge/release.md` ship whole-file in raw mode, without regions; local grants belong in root-runtime project extensions. New work uses `odd/tasks/` feature documents; the two canonical ODD templates (`.aicore/core/odd/tasks/_template.md`, `.aicore/core/odd/features/_template.md`) ship whole-file in raw mode, while feature records stay source-local. The `odd/evidence/_template.md` template was retired: a destination that already received it must remove both the stale copy and its stale binding entry, and `check` reports that the destination is not current with a drift naming the source and its destination (`reconciliation required: odd/evidence/_template.md -> ... (unestablished)`) until it does, through its own destination-owned reconciliation. The shared catalogs ship in full from `.aicore/core/knowledge/diagnostics/symptoms.md` and `.aicore/core/knowledge/diagnostics/problems.md` (the known-problem register is empty of rows as shipped). The debt register (`.aicore/core/knowledge/debt.md`) ships its frame alone — the payload the retired 0-entry seed used to carry — and its filed entries are project-region content: AICore's filed debt is never copied into a destination, and no seed template ships. Diagnostic guidance ships its shared contract from `.aicore/core/knowledge/diagnostics/diagnostic-guidance.md`, its historical context staying project. Destination-filed records live in the destination's project region, survive every region sync, and are never substituted — distinguish filed history, which never ships, from the shared catalog, which does.

   Existing destination bindings need destination-owned migration planning: renamed source paths become uncleared, and enrollment alone does not resolve existing mappings; the procedure is under [Migrating a renamed shared region source](#migrating-a-renamed-shared-region-source). Changing a workflow binding from region to raw overwrites the whole destination file, including former project bytes; raw transport creates no reconciliation report or `pending` entry. Preserve local grants in their appropriate destination-owned home before an authorized migration. This source change neither performs destination migration nor authorizes manual binding edits.
3. Select architecture through `.aicore/core/architecture/README.md`: common contract, applicable shape(s), implementation guide, then `.aicore/core/architecture/testing/architecture.md` and its testing guide. A destination never edits a distributed architecture file: if its stack differs, it adds a destination-owned guide copied from `.aicore/core/architecture/implementation/stacks/_template.md` for implementation mappings or `.aicore/core/architecture/testing/stacks/_template.md` for testing mappings, and obtains the applicable review. Runtime specs retain procedures and gates. Record destination reconciliation in its `.aicore/reconciliation/` records for region-mode units; do not replace mandatory bytes.
4. Substitute your real tooling only in destination-owned project extensions or destination configuration. Do not edit protected mandatory text. The core ships neutral on purpose. The `.aicore/core/architecture/` raw directory root clears current and future nested files subject to cache exclusions; new architecture files must arrive with their consumers, and testing documents live only under `.aicore/core/architecture/testing/`. They require destination-authorized `init --bind-cleared` enrollment at the selected revision, and an `apply` also binds a newly cleared `raw` path and creates its absent target in the same run; only a new markerless destination needs `init`. Destination agents alone reconcile displaced duplicates and local extensions of region-mode units; nonempty `pending` or a reconciliation blocker blocks acceptance until `check` exits `0`. Architecture ships byte-for-byte whole-file, so no architecture path enters `pending` and no reconciliation report exists for it: a destination edit to a distributed architecture file is overwritten by the next write, and a `check` run before that write reports the byte difference. This source update does not perform or claim destination migration.
5. Recurring updates run from an AICore checkout, after an approved refresh of the protected upstream tip, using the `aicore` CLI at the checkout root:

   ```bash
   pnpm aicore apply \
     --source <source-dir> --destination <destination-dir> \
     --bindings <bindings-file> --source-revision <40-hex>
   pnpm aicore check \
     --source <source-dir> --destination <destination-dir> \
     --bindings <bindings-file> --source-revision <40-hex>
   ```

   `apply` splices each source `core` region into its destinations (and byte-copies raw bindings or merges a JSON/JSONC config's top-level keys, the `mcp` key by server name) and pins the revision; `check` verifies every destination core region against the pinned revision and requires `pending` empty, exiting `0` only when current. A failed `check` blocks acceptance until the drift is reconciled. A local branch that was not refreshed is not live remote truth.

**Editor targets.** The shared content reaches either editor identically: the same skills (`.agents/skills/<name>/`, a root both editors discover natively), the same shared rules (`.aicore/core/knowledge/agent-rules.md`) and the same shared documents, with the destination's own content preserved. The agents are delivered to each editor's own agent directory — `.opencode/agents/` for OpenCode and `.cursor/agents/` for Cursor — and the project configuration is sourced from and delivered to `.opencode/opencode.jsonc` for OpenCode only: neither the AICore source nor an OpenCode destination uses a root `opencode.jsonc`. **A Cursor destination therefore receives no project configuration, and its Git and GitHub permission posture is not enforced by anything this project distributes** — Herald 📯 (Release Manager)'s Git/GitHub exclusivity remains a workflow contract, not a Cursor-enforced permission model. Choose the target when enrolling (`pnpm aicore sync --target <destination> --editor opencode|cursor`); the enrollment records the editor (`opencode` or `cursor` only), and a destination's editor is fixed by its enrollment, so changing it is a destination-owned migration rather than a synchronization.

**Ownership on sync.** Region mode delivers the source `core` region and preserves destination `project` bytes. Raw mode copies the whole file. Merge mode (the harness config) replaces source-owned top-level keys while destination-only JSONC keys survive; the `mcp` key merges by server name so extra destination MCP servers survive and a same-named server is core-wins. Core `permissions` are restored on every sync — that is the synchronization contract, not a runtime security guarantee. Per-agent model selection is destination-owned agent frontmatter and survives repeat synchronization.

**Retired agent definitions.** A previous revision distributed fourteen specialist agent runtimes under `.opencode/agents/` (`.cursor/agents/` for a Cursor destination); thirteen were retired. That root is region-mode, so a destination's copies of the retired files are **preserved, never deleted automatically**: each becomes a `pending` entry and `check` exits non-zero until the destination itself preserves any `project`-region content it wants to keep, deletes the obsolete file, and removes the matching `pending:` entry. The reconciliation is the destination's own: move any `project`-region content it wants to keep into its own skill or documentation, delete the obsolete file, then remove that path from `pending:`. Only an exclusively Core-owned `raw` file is ever removed automatically.

**Durable opt-outs.** A destination lists unwanted cleared sources under `exclude:` in its `.aicore/core.yaml`. Excluded sources are never bound and never re-enrolled, including by `init --bind-cleared`. Adding an exclusion after the files are already installed does not delete them: the destination is listed under `pending` until its owner deletes the files. Core Sync automatically deletes only exclusively Core-owned managed files (`MODE_RAW`) when their sources are retired; shared `MODE_REGION` and `MODE_MERGE` files, and destination-owned files, are preserved. `AGENTS.md`, `.opencode/opencode.jsonc` and the shared tooling root `.aicore/core/tooling/` are the destination's baseline and cannot be excluded — not by naming the source itself, one of its files or descendant directories, nor by naming a directory root that contains it.

**Secrets (OpenCode only).** The shipped Context7 header uses `{file:../.secrets/context7-api-key}` (relative to `.opencode/`, so the project's own `.secrets/`). OpenCode enrollment creates `.secrets/` when missing, an empty `context7-api-key` placeholder when missing, and an effective `.gitignore` rule `.secrets/`; it never copies credential contents from the source. Cursor enrollment creates none of those.

**MCP that ships versus what stays here.** The distributed OpenCode configuration registers `chrome-devtools`, `memories`, `context7`, `astgrep`, and `semgrep`. `astgrep` launches the official experimental MCP via `uvx` from a pinned git revision and still needs the Rust `ast-grep` CLI on `PATH`. `semgrep` launches the official `semgrep mcp` subcommand via `uvx` from pinned `semgrep==1.182.1`; the analysis engine remains Python. Neither launcher names `.opencode/tooling/` or `mcp-servers/`. `system-one` and the disabled `qmd` remain in this checkout but are omitted from distribution. Existing destination QMD entries remain destination-owned and may require reconciliation. Cursor enrollment ships no MCP configuration.

**Cursor limitations.** Agents land at `.cursor/agents/`; skills stay at `.agents/skills/`; `AGENTS.md` loads. No Cursor MCP file or permission model is shipped. OpenCode `instructions[]` is OpenCode-only — Cursor reaches those files through `AGENTS.md` on demand.

**Bootstrap.** From an AICore checkout, enroll with `pnpm aicore sync --target <destination> --editor <opencode|cursor>`. First enrollment leaving region reconciliation `pending` is expected: `check` exits `1` until the destination clears `pending`. Recurring updates use `pnpm aicore apply` then `pnpm aicore check` as in step 5.

### Migrating a renamed shared region source

A cleared region source can be **renamed** upstream. `.aicore/core/knowledge/agent-rules.md` is the shared rules document; a destination that received it as `.aicore/core/knowledge/agents.md` still holds that old file and its binding. A changed clearance registry does not migrate a destination: the new key enrolls the new path, while the old binding is preserved and its destination becomes a `pending` entry. This is destination-owned migration — the source operator never performs it — and no synchronization command performs it either.

The two commands differ, and neither statement is the other's:

- **`check`** withholds a `current` certification while the old source is unreconciled. It reports `reconciliation required: <old source> -> <old destination> (unestablished)`, and the destination root blocker names the same pair.
- **`apply`** completes the destination's unrelated valid updates in that same run: distributable region, raw and merge bindings are written and the revision is pinned. An outstanding region reconciliation does not by itself prevent that. It does not delete the preserved region file, resolve the stale binding, or clear the `pending` entry.

Before changing anything, the destination's authorized agent establishes its pinned AICore revision, its own `.aicore/core.yaml` bindings and `pending` list, which file carries the old source's destination-owned content, and whether a file already occupies the new path.

**Preferred order — rename first, then sync.** This keeps every destination-owned byte in place and copies nothing:

1. Confirm the new path does not already exist, then rename the destination file `.aicore/core/knowledge/agents.md` → `.aicore/core/knowledge/agent-rules.md`. Both regions, the markers and the frontmatter move with it; only the name changes.
2. Remove the stale `bindings:` entry whose `source` is the old path. Where one binding maps that source to **several** destinations, reconcile each destination path deliberately instead of deleting the entry wholesale. Leave `root:`, `editor:`, `exclude:` and every unrelated binding untouched.
3. Preserve every unrelated `pending:` entry. The old path's own entry is the exception: once the renamed file is verified to hold everything that entry's destination owned, delete that path's entry from `pending:` — a leftover entry no binding claims can never be reconciled, and `check` exits non-zero for as long as it remains. No other entry is cleared, and no entry is removed merely because its path changed.
4. Run `apply` with the AICore revision that carries this rename — it binds the new source to the renamed file and splices the `core` region, leaving the `project` region untouched — then `check`, and require exit `0`.

**Recovery when `apply` already enrolled the new source.** `apply` creates `.aicore/core/knowledge/agent-rules.md` when it is absent, with the source frontmatter, the core region and an **empty** project region, while the old file is preserved and listed in `pending`. Do not assume that project region is empty of what the destination had customized: compare the old file's `project` region and frontmatter with the new file, reconcile all destination-owned content into the new file, and only then delete the obsolete copy, remove the stale binding entry and clear that path's `pending` entry.

**Other destination states.** A destination that never received the old source holds no such binding and completes no steps. A fresh destination enrolls the new path directly and owes nothing. A destination already holding an unrelated file at the new path faces conflicting ownership: stop that migration and reconcile explicitly — the write never overwrites that body, because a marker-bearing file keeps it in a project region for review and a markerless one fails the write closed.

Verify preservation before deleting anything: the obsolete file must hold no destination-owned content the new file lacks. If identity, ownership or expected content cannot be established, stop that reconciliation and ask.

### Synced surfaces carry no local version

A synced surface carries no destination-local version field, in the root runtime spec or in an agent definition. Provenance is the pinned revision in the destination's own `.aicore/core.yaml` bindings (`core_revision`), and a destination records its own changes in its Git history and its feature document `## Log`. A synchronization never resets or advances a version field, because no version field exists; a Git diff against the adopted revision, not a marker, selects token-bearing merge behavior.

A destination's **active runtime** carries destination-only identity: its root runtime spec names the destination project and holds its own context in the project region, with no AICore identity, repository, management-tool, reuse-guide, provenance, or lineage reference. Source identity stays authoritative in the adopter's `.aicore/core.yaml` bindings, which are the provenance record.

### Root document layout

The root instruction document `AGENTS.md` carries one project-owned heading — an unmarked H1 naming the project — above the core region:

```markdown
# Cipher — <project identity>

<!-- core:begin -->
## Mandatory core
...
<!-- core:end -->

<!-- project:begin -->
## Project scope
...
<!-- project:end -->
```

The title belongs to the destination: synchronization preserves its bytes, never writes it, and never derives one from a directory name. The project region and that single title line are the only project-owned areas; the core region stays shared, and it carries no root-document H1. The title is an ATX H1 (`# …`); a Setext level-one heading (`Title` over a `=` underline) is still detected, but as non-canonical content above the marker or as a duplicate, never silently accepted, and the destination converts it. Headings are read only outside fenced and indented code; a heading written as raw HTML is ordinary content.

Root YAML frontmatter is legitimate destination-owned metadata and is preserved: it is never generated and never refreshed from the source. `check` therefore reports no frontmatter drift for a root document. A retired `version` or `local-version` key in it is reported as the same one-time reconciliation item as elsewhere, and unrelated keys are left alone.

A markerless document is enrolled with its one unambiguous leading H1 promoted to the title position; competing headings are left where they are for the destination to resolve. When the title is absent, inside the project region, or duplicated, the run records the destination in `pending` and the blocker states the one-line local edit. A missing title is therefore an intermediate enrollment state, never an accepted final one.

`AGENTS.md` is an instruction document, not an agent definition. Neither supported editor documents a frontmatter contract for it, so it has none: synchronization never generates root frontmatter, never transfers source metadata into it, and preserves existing root frontmatter apart from reporting a retired version key. Agent definitions, skills and the merged configuration keep their own native contracts.

### Neutral core and source-owned state

Each destination records its bound source files and the pinned core revision in its own `.aicore/core.yaml` bindings file, with its reconciliation reports under `.aicore/reconciliation/`. AICore keeps no adopter registry and no cross-destination verification checker — destination bindings are destination-owned state. Every other shipped AICore surface stays neutral and names no adopter (gitignored temporal output is not shipped).

Substitute real tooling only in destination-owned project extensions or destination configuration. Do not edit protected mandatory text to retokenize it: the core ships neutral on purpose, and a local grant never creates authority forbidden by core.

The shared infrastructure an agent references is the layout in [Repository map](#repository-map); nothing in that layout is optional for an adopting project.

The `incident-workflow` skill scaffolds a per-ticket working analysis and collapses it to one ticket record at close; a destination adapts its template paths and validator to its own project, as it does for any destination-owned path.

### New project — start from this repository

Clone AICore, then remove only source-local state so the fresh project starts clean: `output/`, `docs/research/`, `docs/README.md` (remove or rewrite as the destination's own documentation map), `.aicore/core/knowledge/debt.md` filed entries, AICore's git history, and each region-mode delivered file's source-local `project` content. ODD feature documents in `odd/tasks/` are the active record. Keep destination-owned records, evidence, and history intact. Customize the project-extensions sections (`.aicore/core/knowledge/`, MCP servers, models) to your stack, and add destination-owned architecture guides as [.aicore/core/architecture/README.md](.aicore/core/architecture/README.md) directs rather than editing a distributed architecture document; keep the core regions untouched. Do not treat the clone as enrolled: future `core-sync apply` or `core-sync check` runs require an authorized enrollment first — `core-sync init --bind-cleared` from a **separate** AICore source checkout at the selected revision, under the same clearance and applicable-target-precondition review as any destination. Never run core-sync with an overlapping source and destination root, and never assemble the destination's `.aicore/core.yaml` bindings by hand; the enrollment writes the bindings and pins the revision.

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
- Skills `git-commit` and `git-pr` write `output/commit.txt` / the delivery's own publication input inside a work-specific preparation directory, plus the publication body `git-pr` generates from it (covered by the `output/` ignore) and, with `git-branch-name`, assume git + pnpm and the GitHub CLI (`gh`) — the dev-team defaults.
- Each destination's adopted content is bound by its own `.aicore/core.yaml`: it maps each source file to its destination paths and pins the `core_revision` the destination was enrolled at. The bindings are destination-owned state — AICore keeps no adopter registry.
- This project uses `memories` for optional cross-session recall. QMD is configured but disabled; its machine-local index is stale after the shared-rules rename and a query previously failed to load a model. Native search and source reads are the default. Neither service is storage of record: durable knowledge belongs in repository surfaces, never memory-only.
