# Core synchronization

Synchronization distributes a destination's exclusively Core-owned resources from a pinned source revision: it creates what is missing, updates what it already manages, retires what left the distribution, and refuses to touch a path a project already owns. The OpenCode configuration is the one documented shared-ownership exception.

**Status:** achieved

## Requirements

- [x] R1 — A single command synchronizes a destination: it creates the desired distribution where nothing exists, updates what it already manages, retires what left the distribution, and reports the resulting state.
- [x] R2 — The destination and editor chosen on a first run are persisted locally and reused by later runs that supply no arguments.
- [x] R3 — An explicitly supplied destination or editor overrides the persisted selection and is recorded.
- [x] R4 — Only an editor profile this build implements is accepted; an unknown one is refused with a clear message rather than substituted.
- [x] R5 — A destination's editor is fixed by its enrollment: a later run requesting another editor is refused and writes nothing.
- [x] R6 — Source identity is supplied by configuration and never obtained by synchronization executing Git; an absent or malformed identity stops the run.
- [x] R7 — The destination's synchronization state location and the source checkout location are resolved without per-run arguments.
- [x] R8 — Distribution clearance is enforced: only resources cleared for distribution are delivered.
- [x] R9 — A run that cannot confirm a destination's state reports it as not current; verification reports current only when every desired path is present, the inventory matches the desired set, and the pinned revision is the requested one.
- [x] R10 — Synchronization never modifies its source and keeps operator-local configuration separate from distributed content and destination-owned records.
- [x] R11 — An unsafe write target is refused before the first write: a symbolic link, a non-regular file, a path resolving outside the destination root or inside the source tree, and two targets that alias one file.
- [x] R12 — A refusal writes nothing and an applied run reports what it changed; an outcome that leaves the destination not current exits non-zero.
- [x] R13 — Shared skills are distributed under `.agents/skills/`, which every supported editor discovers natively, and no skill is duplicated into an editor-specific directory.
- [x] R14 — Shared documentation lives under `.aicore/core/` in both the source and a destination.
- [x] R15 — Each supported editor receives the same shared content at the same paths, agents are delivered to that editor's own agent directory, and the Core contract and rules reach OpenCode through its configured `instructions` list and a Cursor project as always-applied rules under `.cursor/rules/` written from the same canonical files; capability differences are documented rather than implied.
- [x] R16 — The synchronization engine is TypeScript, with no Python engine or interpreter dependency in the synchronization path.
- [x] R17 — Distribution artifacts are ordinary files and directories: a link in the source is never followed or delivered, a managed destination path that is a link is refused, and content synchronization does not manage is left untouched.
- [x] R18 — The distributed payload is independent of the source checkout's dependency installation: installation directories, the version-control directory and interpreter caches never join a distribution set.
- [x] R19 — A secret-file reference resolves inside the destination project and never outside it; secret contents are never distributed or overwritten, and the destination's ignore rule covers the directory.
- [x] R20 — Distributed configuration references only integrations usable at the destination.
- [x] R21 — Every distributed file is exclusively Core-owned and every project-owned file exclusively project-owned, with no managed region; the OpenCode configuration is the single documented merge exception and keeps its top-level key merge, with MCP servers merged by name.
- [x] R22 — A distributed file lives under `.aicore/core/` unless a native editor location is required for discovery or runtime behaviour; no file is relocated for structural consistency alone.
- [x] R23 — A destination reads, runs and updates its local copy without knowing about or depending on the upstream repository the distribution came from.
- [x] R24 — Synchronization creates every desired path that is new, updates or recreates every managed path still in the distribution, deletes every managed path absent from it once the operator confirms the retirement, leaves a path in neither untouched, and performs no operation on a retired path that is already absent.
- [x] R25 — Synchronization is content-agnostic: it does not detect local modifications, interpret or compare distributed content, reconstruct earlier versions, consult version-control history, or introduce historical hashes.
- [x] R26 — A previously registered, exclusively Core-owned path is replaced by the desired distribution whatever its current content or age, and a content difference between such a file and its desired distribution is not a synchronization conflict.
- [x] R27 — A desired path that already exists and is not registered as Core-owned is an ownership collision, and a project-owned file is never adopted into the distribution automatically.
- [x] R28 — Every ownership collision is detected before the first distribution operation, and the preflight collects all detectable collisions rather than stopping at the first.
- [x] R29 — When any ownership collision exists the run performs no distribution operation: nothing is created, updated, recreated or deleted, no project-owned file is modified, and the managed-path inventory is unchanged.
- [x] R30 — A collision-blocked run's only write is a destination-local report, and the run's terminal output names that report's path.
- [x] R31 — The report states the blocked outcome, every detected collision with its exact path and factual reason, and confirms that no distribution operation began and that no distributed file and no inventory entry was modified; it imposes no reconciliation phase, invokes no agent and asks for no version-control investigation.
- [x] R32 — When the report cannot be written, the terminal output still states that failure and reports the detected collisions.
- [x] R33 — The clearance registry cannot express shared ownership: no distributed path can be delivered as shared, and no path can become a Core-owned destination through a stale shared-ownership declaration. A destination's migration of content written by the retired shared-ownership engine is the destination's own, and synchronization never performs it.
- [x] R34 — A planned deletion is listed and confirmed: an accepted answer deletes exactly those paths, a declined answer stops the run with every file and the inventory unchanged, and a run without a terminal deletes nothing and reports the paths.
