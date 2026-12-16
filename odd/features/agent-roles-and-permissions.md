# Agent roles and permissions

The set of agents that holds the project's execution responsibilities and the boundary between what a role's runtime declares mandatory and what the harness lets it execute: which roles exist, what each one assures, where specialist knowledge lives when it is not a role, which command families each role holds, and how an ungranted privilege is satisfied without widening that role.

**Status:** achieved

## Requirements

- [x] R1 — Every agent in the roster carries a runtime specification whose frontmatter conforms to the editor's native agent contract and carries no repository version metadata; its effective permission grant is the merged, ordered rule set the platform evaluates, which may be declared in the agent's Markdown frontmatter, in a matching agents configuration entry, or both.
- [x] R2 — The roster holds no role whose responsibilities duplicate another's, and a role that stops supplying unique assurance is removed rather than retained as an optional duplicate.
- [x] R3 — The primary agent performs implementation, verification and closure directly, and no separate authoring or accepting role is required for that work to proceed.
- [x] R4 — Specialist procedural knowledge that is not architectural authority lives in an on-demand skill rather than in a role, and no skill is presented as an independent reviewer, as a separate execution context, or as permission isolation.
- [x] R5 — Roster additions and removals are a user decision.
- [x] R6 — Work is performed inline by default, and delegation happens only for a named reason rather than because a role exists.
- [x] R7 — An independent review is available when the user requests one and may be recommended when a declared high-risk change justifies it, but it is never a delivery prerequisite, its absence is never a finding or a pending check, and no stand-in verdict is created when it does not run.
- [x] R8 — Every command a role's runtime declares mandatory resolves to an authorized execution path for that role, or is reported unavailable with the control it discharges recorded as unverified and no clean verdict issued.
- [x] R9 — A role's granted command set stays inside the operations its documented responsibility names, and a name appearing in an agent runtime is never itself an authorization.
- [x] R10 — The implementing role can run the repository's own read-only lint, format-check, typecheck and reviewed test verification for its assigned slice, without gaining any mutating package-manager operation.
- [x] R11 — Git and GitHub execution remains a single role's authority: in the distributed OpenCode configuration, command-layer permissions close `git` and `gh` to every other role while preserving dangerous-operation safeguards and documenting variants the command layer cannot block; on Cursor, which receives no distributed project configuration, that exclusion remains a workflow contract rather than editor-enforced permissions.
- [x] R12 — Pull-request merge stays outside every agent's reach by any mechanism — including the hosting API and browser automation — even under an explicit user instruction, and the release executor's authority explicitly excludes it.
- [x] R13 — An operation a role is not granted is satisfied by routing it to the role that owns it or by a user decision, never by widening the requester's command set.
- [x] R14 — A granted or denied command is established by observed harness behaviour, never by reading the configuration that is supposed to produce it.
