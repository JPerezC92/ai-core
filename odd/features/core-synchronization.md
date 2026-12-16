# Core synchronization

Synchronization distributes a destination's exclusively Core-owned resources from a source checkout: it creates what is missing, updates what it already manages, retires what left the distribution, and never adopts or overwrites a path a project already owns without explicit confirmation. The OpenCode configuration is the one documented shared-ownership exception.

**Status:** achieved

## Requirements

- [x] R1 — A single command synchronizes a destination: one run performs the whole lifecycle and reports the resulting state.
- [x] R2 — The destination and editor chosen on a first run are persisted locally and reused by later runs that supply no arguments.
- [x] R3 — An explicitly supplied destination or editor overrides the persisted selection and is recorded.
- [x] R4 — Only an editor profile this build implements is accepted; an unknown one is refused with a clear message rather than substituted.
- [x] R5 — A destination's editor is fixed by its enrollment: a later run requesting another editor is refused and writes nothing.
- [x] R6 — Synchronization never executes Git: it distributes the files of the source checkout it is given and obtains no source identity of its own.
- [x] R7 — The destination's synchronization state location and the source checkout location are resolved without per-run arguments.
- [x] R8 — Distribution clearance is enforced: only resources cleared for distribution are delivered.
- [x] R9 — A run that cannot confirm a destination's state reports it as not current; verification reports current only when every desired path is present and the inventory matches the desired set. It does not compare content and does not claim the destination holds the newest bytes.
- [x] R10 — Synchronization never modifies its source and keeps operator-local configuration separate from distributed content and destination-owned records.
- [x] R11 — An unsafe write target is refused before the first write: a symbolic link, a non-regular file, a path resolving outside the destination root or inside the source tree, and two targets that alias one file.
- [x] R12 — A refusal writes nothing except the destination-local collision report when the list is long; an applied run reports its outcome and every retired path; an outcome that leaves the destination not current exits non-zero.
- [x] R13 — Shared skills are distributed under `.agents/skills/`, which every supported editor discovers natively, and no skill is duplicated into an editor-specific directory.
- [x] R14 — Shared documentation lives under `.aicore/core/` in both the source and a destination.
- [x] R15 — Each supported editor receives the same shared content for its selected units, at its Core path for the shared files and at that editor's own agent directory for agents. The delivered always-loaded contract and rules reach OpenCode through its configured `instructions` list and a Cursor project as always-applied rules under `.cursor/rules/`, written from the same canonical files; capability differences are documented rather than implied.
- [x] R16 — The synchronization engine runs natively on Node.js from its TypeScript source, with no external interpreter dependency in the synchronization path.
- [x] R17 — Distribution artifacts are ordinary files and directories: a link in the source is never followed or delivered, a managed destination path that is a link is refused, and content synchronization does not manage is left untouched.
- [x] R18 — The distributed payload is independent of the source checkout's dependency installation: installation directories, the version-control directory and interpreter caches never join a distribution set.
- [x] R19 — A secret-file reference resolves inside the destination project and never outside it; secret contents are never distributed or overwritten, and the destination's ignore rule covers the directory.
- [x] R20 — Distributed configuration references only integrations usable at the destination.
- [x] R21 — Every distributed file is exclusively Core-owned and every project-owned file exclusively project-owned, with no managed region; the OpenCode configuration is the single documented merge exception and keeps its top-level key merge, with MCP servers merged by name.
- [x] R22 — A distributed file lives under `.aicore/core/` unless a native editor location is required for discovery or runtime behaviour; no file is relocated for structural consistency alone.
- [x] R23 — A destination reads, runs and updates its local copy without knowing about or depending on the upstream repository the distribution came from.
- [x] R24 — Synchronization creates every newly cleared desired path during an ordinary run without a separate enrollment command, updates or recreates every managed path still in the distribution, deletes every managed path absent from it once the operator confirms the retirement, leaves a path in neither untouched, and performs no filesystem operation on a retired path that is already absent while dropping its inventory entry in the run that completes the retirement.
- [x] R25 — Except for the documented OpenCode configuration merge, synchronization is content-agnostic: it does not detect local modifications, interpret or compare distributed content, reconstruct earlier versions, consult version-control history, or introduce historical hashes.
- [x] R26 — A managed, exclusively Core-owned path is replaced by the desired distribution whatever its current content or age, and a content difference between such a file and its desired distribution is not a synchronization conflict.
- [x] R27 — A desired path that already exists and is not registered as Core-owned is an ownership collision; it is never adopted without explicit confirmation.
- [x] R28 — Every ownership collision is detected before the first distribution operation, and the preflight collects all detectable collisions rather than stopping at the first.
- [x] R29 — A confirmed adoption replaces the colliding files, records those paths as Core-owned, and completes the run; a declined or non-interactive run writes nothing and leaves the files and the inventory unchanged.
- [x] R30 — A collision list longer than the configured threshold is written to a destination-local report and the terminal shows the count and the report path; a shorter list is shown in the terminal.
- [x] R31 — The report states the collision list, the consequence of confirming and the consequence of declining, and prescribes no repair procedure, invokes no agent and asks for no version-control investigation.
- [x] R32 — When the report cannot be written, the terminal output states that failure and still reports the collision count.
- [x] R33 — A planned deletion is listed and confirmed: an accepted answer deletes exactly those paths, a declined answer stops the run with every file and the inventory unchanged, and a run without a terminal deletes nothing and reports the paths.
- [x] R34 — Every cleared record declares one distribution unit (`baseline`, `development` or `incident`); a record without a unit, or with a unit outside those three, is refused as malformed input instead of being distributed on a guess.
- [x] R35 — A destination receives the baseline plus the units it selected. The selection is recorded in its inventory and reused by later runs, an inventory that records none receives every selectable unit, naming the baseline or a unit the build does not offer is refused, and verification reports the units it checked.
- [x] R36 — A development-only installation carries no incident content or reference: baseline and development documents name no incident-unit resource, and the incident instructions (`.aicore/core/knowledge/incident-handling.md` in OpenCode instructions and `.cursor/rules/incident-handling.mdc` on Cursor) are delivered and loaded only with the incident unit. Unit selection and destination `exclude:` filter undelivered cleared paths out of destination OpenCode instructions, while a full installation carries all three instructions and all three Cursor rules.
- [x] R37 — Changing which documents are loaded never changes a cleared path or its distribution mode, so no destination owes a reconciliation for it.
- [x] R38 — A distributed instruction surface carries no destination-local version field, in the root runtime spec or in an agent definition, and no provenance marker in the file: the destination records its own changes in its own history.
