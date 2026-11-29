# Source-local documentation

This directory holds AICore's reusable research. It is not a second workflow router or a required shared dependency. Current runtime authority starts at [AGENTS.md](../AGENTS.md); task-specific reads and ODD classification belong to [.aicore/core/knowledge/agent-workflow.md](../.aicore/core/knowledge/agent-workflow.md).

| Material                   | Canonical location                             | Purpose and boundary                                                                                               |
| -------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Saved research             | [research/README.md](research/README.md)       | Single catalog of reusable evidence; topic/source provenance, applicability and freshness, not execution approval. |
| New research-record format | [research/_template.md](research/_template.md) | Single template for new domain/topic records; existing multi-file publications retain their supporting evidence.   |

## Other canonical owners

- **Operational rules and registers:** [knowledge/agent-rules.md](../.aicore/core/knowledge/agent-rules.md), [knowledge/debt.md](../.aicore/core/knowledge/debt.md), [diagnostic symptoms](../.aicore/core/knowledge/diagnostics/symptoms.md), [problem patterns](../.aicore/core/knowledge/diagnostics/problems.md) and [diagnostic guidance](../.aicore/core/knowledge/diagnostics/diagnostic-guidance.md).
- **Architecture and testing definitions:** [architecture/README.md](../.aicore/core/architecture/README.md) selects common/shape/implementation guides and the separate testing contract/guides. Documentation review does not establish code conformance.
- **Current feature scope and decisions:** `odd/tasks/<YYYY-MM-DD>-<feature-name>.md`.
- **Research preparation/publication ownership:** [AGENTS.md → Saved-research bindings](../AGENTS.md#saved-research-bindings) selects this repository's storage and owner; Cipher 🔓 (Lead Orchestrator) owns the research procedure, reuses verified evidence before investigating again, and authors the durable record at its assigned path subject to the existing approval gates. A catalog entry is not publication authorization.
- **Temporary artifacts:** `output/research/`, `output/audits/` and `output/design/` are gitignored drafts/reports, not the sole durable home of reusable evidence.

Directory spelling does not change authority: research and historical prose cannot supersede the current governing runtime, workflow, feature or architecture owner.
