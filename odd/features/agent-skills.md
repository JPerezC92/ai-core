# Agent skills

How AICore authors, packages and distributes reusable skills and their standalone runtime utilities: portable metadata and context-efficient guidance, self-contained TypeScript utilities running natively on Node.js without cross-skill coupling, and workspace-catalog dependency resolution for distributed skill packages.

**Status:** achieved

## Requirements

- [x] R1 — Skill authoring preserves valid metadata, safety, authorization and ownership obligations while distinguishing portable, runtime and local requirements.
- [x] R2 — Skill authoring loads specialized guidance only when its operation requires it and keeps universal safeguards available.
- [x] R3 — Distributed skill runtime utilities use TypeScript as their authoritative implementation source and execute natively on the declared Node.js runtime without a build step or bundle.
- [x] R4 — Tests for distributed skill runtime utilities execute under Vitest within each skill package.
- [x] R5 — Each skill utility distributes its TypeScript source modules within its own skill directory, imports no runtime modules from other skills or from `cli/aicore/`, duplicates no shared validation schema across skills, remains independently distributable and executable from an isolated copy, and documents any justified runtime dependency and Node.js requirement.
- [x] R6 — A distributed skill package resolves its shared dependency versions through the workspace catalog, and a receiving project declares both those catalog entries and its own runtime floor, listing the skill as a workspace member.
- [x] R7 — Architecture, code and testing review skills keep compact rubrics that cite their owning architecture and testing contracts by rule identifier, require exact `file:line` and rule-ID citations on every `[FAIL]`, cite the shared Mode A / Mode B protocol from `code-review` instead of duplicating it, and run in the monotonic fail-fast order `architecture-review` → `code-review` → `test-review` over touched surfaces only.
