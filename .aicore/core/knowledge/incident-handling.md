# Incident handling rules

The rules for formal incident identification, handling and escalation. This document travels with the `incident` unit; a destination installed for the development unit alone does not receive it.

## Register-first identification (HARD RULE)

Before formal incident identification or handling, load `incident-workflow` and follow its register-first identification, admission and close-out procedures. An incident verdict never authorizes a fix, register mutation or destructive close-out. Project registers and ticket-system operations remain destination-owned and gated.

## Diagnostic recovery

**Unexpected errors:** Inspect the actual error and relevant evidence, respect authorization and permissions, and assess whether applicable known-problem knowledge can help. Consult relevant available diagnostic catalogs and registers when they exist; use their evidence to propose a known solution, never as authority to mutate state. An ordinary development error does not itself start a formal incident, initialize incident artifacts, or require an incident register. Stop or escalate when the applicable boundary requires it.

**Version-first rule (S-01/2-class errors):** before any workaround, check whether a newer supported version of the offending tool is available. If an upgrade is recommended, the dependency review covers it and the user approves it before execution; then re-verify.

**Stop-and-ask rule (S-07):** two consecutive failures of the same operation, or a long-running/expensive operation that grinds, means STOP — reassess the approach and report bounded options. Do not keep retrying.

## Prior-incident parameter quarantine

Reuse a prior incident's query structure only after replacing ALL parameter values with the current ticket's values (prior-incident parameter quarantine).

## Ticket-system boundary

Ticket-system operations remain destination-owned and gated. Never mutate a ticket system without the applicable approval.

## Task navigation

| Task                                       | Applicable read-pointers and boundary                                                                                                                                                                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formal incident identification or handling | Load `incident-workflow` and follow `## Register-first identification (HARD RULE)` above; archives remain evidence-only.                                                                                   |
| Incident escalation synthesis or routing   | Follow `.aicore/core/knowledge/escalation-policy.md` for the routing contract and sole matrix template; this project's ticket-system mappings and existing approval/execution owners remain authoritative. |
