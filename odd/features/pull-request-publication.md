# Pull request publication

Pull request publication turns one living structured JSON input into the canonical GitHub pull request description in one stage under the unified `git-pr` skill, separating content authoring from Git/GitHub execution so agents provide validated data, the utility renders the body deterministically, and publication verifies attribution and exact persistence in memory.

**Status:** achieved

## Requirements

- [x] R1 — One JSON file per pull request is the only manually maintained publication content.
- [x] R2 — Agents populate and update that JSON; they never author or edit the Markdown description, its headings, tables, checkboxes, findings or evidence.
- [x] R3 — One authoritative validation point validates the JSON before every creation or review update: syntax, required fields, supported schema version, field types and enumerations, and the consistency between test status, evidence, findings and verdict.
- [x] R4 — The utility generates the complete GitHub-compatible Markdown description deterministically, and the generated body is the artifact published to GitHub.
- [x] R5 — Invalid input is refused with a clear error, no body is produced from invalid input, and invalid input cannot reach publication.
- [x] R6 — Generating and publishing one description never depends on a previous JSON input, a previously published body, or any captured prior state.
- [x] R7 — One-stage initial creation (with optional `review.prNumber`) and any later rework or review updates use the same living JSON input and the same utility.
- [x] R8 — The content owner, the delivery-evidence writer and the GitHub executor keep their distinct responsibilities: the delivery-evidence owner owns findings, test-evidence, open-debt and readiness content in the publication input, while Herald 📯 (Release Manager) executes only the single publication write against the exact generated body it is given and never authors, repairs or reticks that content.
- [x] R9 — Attribution scanning covers the title, body, commits and changed files in memory before publication and the persisted title and body after publication, and the persisted capture is confirmed to match the intended publication's open state, immutable head, base branch, title and byte-identical description.
- [x] R10 — Evidence preparation keeps every changed path in its inventory and processes a path as text only when Git does not classify that change as binary, while malformed textual content is still refused.
- [x] R11 — Each delivery prepares its publication input and generated body in its own work-specific preparation directory: a re-run updates only that delivery's own input, and no delivery reads, overwrites or depends on another delivery's artifacts.
- [x] R12 — A published readiness verdict keeps the independent review's verdict and the exact candidate it judged distinct from the current published head, identifies later verification of a corrected head as author verification, and discloses any changed path or material coverage gap the review did not cover; readiness never restates an independent `BLOCK` or `ADVISORY` as a `PASS`.
- [x] R13 — Pull-request content generation, formatting, validation, in-memory local attribution checking and persistence verification are unified under the single `git-pr` skill over one schema and one CLI, with no separate `git-pr-workflow` skill.
