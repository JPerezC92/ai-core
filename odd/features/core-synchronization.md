# Core synchronization

Synchronization distributes a destination's Core-owned resources from a pinned source revision: it creates, updates, recreates and retires the files the distribution declares, and keeps the destination's managed-path inventory current. Requirements the current implementation satisfies are ticked; R27–R42 record the intended exclusive-ownership contract, are not implemented today, and supersede the requirements that depend on shared ownership or on interpreting distributed content — R17, R20, R21, R23, R25 and R26.

**Status:** partial

## Requirements

- [x] R1 — A single command synchronizes a destination: it initializes one that is not yet enrolled, updates one that is enrolled, and reports the resulting currency state.
- [x] R2 — The destination and distribution target chosen on a first run are persisted locally and reused by later runs that supply no arguments.
- [x] R3 — An explicitly supplied destination or distribution target overrides the persisted selection, and the persisted selection records the explicit choice.
- [x] R4 — Only a distribution target whose behavior is implemented is accepted; an unimplemented or unknown target is refused with a clear message rather than silently substituted.
- [x] R5 — A distribution target is never inferred for an existing destination whose selection is unknown; the run stops and asks for it explicitly.
- [x] R6 — Source identity is supplied by configuration and never obtained by synchronization executing Git; an absent or malformed identity stops the run rather than falling back implicitly.
- [x] R7 — The destination's synchronization state location and the source checkout location are resolved without per-run arguments.
- [x] R8 — Distribution clearance is enforced: only resources cleared for distribution are delivered to a destination.
- [x] R9 — An updating run that finds a destination not current reports it as not current and refuses to report it as synchronized; a complete per-path account of every difference is a separate inspection operation, not a property of that run.
- [x] R10 — Synchronization never modifies its source resources and keeps operator-local configuration separate from distributed content and destination-owned synchronization records.
- [x] R11 — Unsafe filesystem write targets are refused before any write: a managed path that is a symbolic link, a non-regular file, a path resolving inside the source tree or outside the destination root, and two managed targets that alias one file or one inode.
- [x] R12 — A refusal is distinguished from an applied change: a refused operation writes nothing, an applied operation reports what it changed and what still requires destination-owner reconciliation, and any outcome that leaves a destination not current exits non-zero rather than reporting success.
- [x] R13 — The shared skills live under `.agents/skills/`, which every supported distribution target discovers natively, and no skill is duplicated into a target-specific directory.
- [x] R14 — The shared documentation is consolidated under `.aicore/core/` in the source and in the destination, while destination-owned synchronization state stays separate from it.
- [x] R15 — Editor delivery: each supported editor receives the same shared content at the same paths, agents are delivered to that editor's own agent directory, and every capability the editor cannot receive is documented rather than implied. Agent discovery, shared-skill discovery and instruction loading are each supported by the editor's own documented discovery rules; behavioural equivalence of delegation and enforcement is not claimed.
- [x] R16 — The synchronization engine is TypeScript, and no Python engine or interpreter dependency remains in the synchronization path.
- [x] R17 — A destination owner can inspect a read-only classification of every bound path and every file those bindings' destination directories hold, before any destination file is changed by that inspection: a path whose ownership cannot be established is preserved and reported rather than proposed for deletion. That inspection is not a preview of an updating run's writes; an updating run does not preview its own writes. An inspection never deletes a destination file, and a path whose ownership cannot be established is never deleted by the run that preserves it.
- [x] R18 — Distribution artifacts are ordinary files and directories: a symbolic link or junction in the source is never followed or delivered, a managed destination path that is a link is refused before writing, and existing destination content that synchronization does not manage — including a link — is left untouched. Content synchronization does not manage is never deleted.
- [x] R19 — A distributed payload is independent of the source checkout's dependency installation: dependency installation directories, the version-control directory and interpreter caches never join a distribution set, and an installed and a dependency-free source deliver the same files.
- [x] R20 — The instruction file synchronization writes and hosts its reconciliation notice in is `AGENTS.md`, which both supported editors discover, and an explicitly named instruction file is honoured instead.
- [x] R21 — OpenCode configuration is owned once and lives under `.opencode/` in both the source and an OpenCode destination, with no second configuration file at the project root. Within that single file, settings the core does not define — including provider configuration, a destination's default model, and additional MCP servers by name — survive every later synchronization unmodified, and per-agent model selection is owned by the destination through agent frontmatter. Core-owned permission settings are restored on the next synchronization when a destination has replaced them; that is the synchronization contract, not a runtime security guarantee, and OpenCode's command restrictions have known limitations that this requirement does not close. Survival is demonstrated by a repeated synchronization, not by a single write.
- [x] R22 — A secret-file reference in the relocated configuration resolves inside the destination project's own local secret directory and never outside the project; missing secret files fail predictably rather than by reading some other location; secret contents are never distributed or overwritten. On OpenCode enrollment the destination's secret directory is created when required and missing, existing secret files keep their exact contents, a missing required credential file is created empty, and the destination's Git ignore file gains an effective ignore rule for that directory without duplicating one or rewriting unrelated rules. Synchronization never changes the Git index.
- [x] R23 — A destination can exclude an optional capability, with these distinct behaviors: before enrollment the resource is neither installed nor bound and needs no reconciliation; after installation the exclusion is never reported as effective while the resource remains present, and resolution is reported through the existing reconciliation mechanism with no deletion performed by synchronization; re-enablement by removing the exclusion delivers the resource again on the next synchronization without restoring an exclusion the owner removed; and the mandatory baseline and safety resources cannot be excluded.
- [x] R24 — Distributed configuration references only integrations usable at the destination: portable integrations ship enabled, integrations requiring destination-side setup are identified as such rather than shipped broken, and source-maintenance-only integrations are not distributed and never become a mandatory dependency of a destination.
- [x] R25 — Obsolete structure left in a managed destination file is detected from the file itself and reconciled by the destination owner: a managed file that still carries content above its core region that it may not carry — including a root document title that is missing, inside the project region, or duplicated — or a root or agent document whose frontmatter still carries a retired key, is reported as requiring reconciliation even after its core region matches and after the destination has cleared its own pending list, and a `check` run refuses to report it current until the destination removes it. The notice distinguishes removal of obsolete structure from preserving destination-owned content and from relocating a legitimate instruction, records the affected destination once in `pending`, and does not repeat once the destination has cleaned it up. Root title evidence is established only once that file's core region matches the source, while every other finding is reported in both states.
- [x] R26 — The root instruction document's title is project-owned: a reconciled `AGENTS.md` carries exactly one H1 above its core region and the managed core region carries no root-document H1, while synchronization preserves the title's bytes and never writes, moves or generates one. Enrollment promotes a markerless document's one unambiguous leading H1 to that position and leaves competing headings for the destination to resolve; a missing title is an intermediate enrollment state that keeps the destination not current until its owner places one; changing a valid title creates no reconciliation; existing root frontmatter is preserved and no frontmatter contract is introduced for the root document.
- [ ] R27 — Every distributed file is exclusively Core-owned and every project-owned file is exclusively project-owned; distribution shares ownership of no file, maintains no Core-owned region inside a project-owned file, and merges content into none.
- [ ] R28 — A distributed file lives under `.aicore/core/` unless a native editor location is required for its discovery or runtime behaviour; no file is relocated for structural consistency alone.
- [ ] R29 — Shared skills are distributed under `.agents/skills/` and destination-specific skills live under `.opencode/skills/`, and no distributed file and no project-owned file occupies the same path.
- [ ] R30 — A destination reads, runs and updates its local Core copy without knowing about or depending on the upstream repository the distribution came from.
- [ ] R31 — Synchronization creates every desired path that is new, updates or recreates every previously managed path still in the desired distribution, removes every previously managed path absent from it, and leaves a path present in neither untouched.
- [ ] R32 — Synchronization is content-agnostic: it does not detect local modifications, interpret or compare distributed content, reconstruct earlier versions, consult version-control history, or introduce historical hashes.
- [ ] R33 — A previously registered, exclusively Core-owned path is replaced by the desired distribution whatever its current content or age, and a content difference between such a file and its desired distribution is not a synchronization conflict.
- [ ] R34 — A desired path that already exists and is not registered as Core-owned is an ownership collision, and synchronization never adopts a project-owned file into the distribution automatically.
- [ ] R35 — Every ownership collision is detected before the first distribution operation, and the preflight collects all detectable collisions instead of stopping at the first.
- [ ] R36 — When any ownership collision exists, the run performs no distribution operation: nothing is created, updated, recreated or deleted, no project-owned file is modified, and the managed-path inventory is left unchanged.
- [ ] R37 — A collision-blocked run's only write is a destination-local diagnostic report, and the run's terminal output names that report's path.
- [ ] R38 — The report states the blocked outcome, every detected collision with its exact affected path and factual reason, and confirms that no distribution operation began and that no distributed file and no inventory entry was modified.
- [ ] R39 — The report is understandable from the destination project's perspective alone and requires no knowledge of the upstream repository that produced the distribution.
- [ ] R40 — The report imposes no reconciliation phase, invokes no agent and asks for no version-control investigation; the destination owner decides whether to resolve the reported paths manually or with its own agents.
- [ ] R41 — When the report cannot be written, the terminal output still states that failure and reports the detected collisions.
- [ ] R42 — Distribution state that predates exclusive ownership never causes a shared-ownership path to be treated as exclusively Core-owned without a migration.

## CLI responsibility boundary

The intended contract separates what synchronization decides from what it must never interpret. A responsibility is either included in the tool or excluded from it, and an excluded responsibility is not performed by any part of the tool.

| Responsibility                                         | Scope    |
| ------------------------------------------------------ | -------- |
| Create distributed files                               | Included |
| Update previously managed files                        | Included |
| Recreate missing managed files                         | Included |
| Delete retired managed files                           | Included |
| Maintain the managed-path inventory                    | Included |
| Detect ownership collisions                            | Included |
| Collect all detectable ownership collisions            | Included |
| Generate a destination-local collision report          | Included |
| Identify the report path in CLI output                 | Included |
| Report execution errors and actual outcomes            | Included |
| Detect local content modifications                     | Excluded |
| Interpret distributed file content                     | Excluded |
| Compare historical content versions                    | Excluded |
| Merge files or managed regions                         | Excluded |
| Preserve customizations inside Core-owned files        | Excluded |
| Automatically resolve ownership collisions             | Excluded |
| Automatically adopt conflicting project-owned files    | Excluded |
| Consult Git history                                    | Excluded |
| Reconstruct previous file versions                     | Excluded |
| Investigate content divergences                        | Excluded |
| Introduce historical hashes for modification detection | Excluded |
| Execute agents for reconciliation                      | Excluded |
| Automatically repair project compatibility issues      | Excluded |
| Introduce automatic rollback or recovery subsystems    | Excluded |
