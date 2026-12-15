---
name: core-sync
description: "Distribute exclusively Core-owned files from a source checkout into a destination: create, update, recreate and retire whole files, detect ownership collisions before any write, and report a blocked run in a destination-local document. Never interprets or compares distributed content. Use when delivering shared rules, skills, agents or documents to a project, when retiring a distributed file, or when a synchronization reports an ownership collision."
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 3.1.0
---

## What I do

Deliver the destination's Core-owned files from the source checkout and keep its managed-path inventory current. Every distributed file is exclusively Core-owned; every file the distribution does not manage belongs to the destination and is never read for a decision, overwritten or deleted.

The engine is content-agnostic. It copies bytes, creates what is missing, retires what left the distribution, and refuses to touch a path a destination already owns. It does not compare historical versions, detect local edits, merge content, consult Git or reconstruct earlier files.

**One documented merge exception.** The OpenCode configuration `.opencode/opencode.jsonc` is delivered by top-level key merge: source keys win, destination-only keys survive, and the `mcp` key merges by server name so destination-only servers persist and a same-named server is source-wins. Its `instructions` list carries only cleared paths the run delivers, so a path left out by unit selection or a destination `exclude:` is removed on merge and in the comparison. Every other distributed path is whole-file.

**Framing, not interpretation.** A cleared row may declare a delivery `format` for one editor. `verbatim` is the default; `cursor-rule` writes the same source bytes behind `---\nalwaysApply: true\n---` so a Cursor destination loads the file as an always-on rule, which is how its contract and rules arrive. The engine prepends that fixed prefix and never reads, parses or compares the payload.

## Ownership and inventory

- The source's `distribution-clearance.json` decides what ships. Only cleared paths are delivered; dependency installation directories, the version-control directory and interpreter caches never join a set.
- The destination's `.aicore/core.yaml` records the managed paths and the distribution units it receives. It records **ownership, not existence**: a managed path that is absent is recreated only while the distribution still wants it.
- A path the inventory does not own is a project file. It is never adopted automatically, and a path outside both the inventory and the distribution is never touched.

## Distribution units

Every cleared record declares one unit: `baseline`, `development` or `incident`. A record without a unit, or with a value outside those three, is refused as malformed input rather than distributed on a guess.

- `baseline` always travels: it is the contract, the rules, the workflow owner, the debt policy and the shared tooling that an enrolled destination needs to run.
- `development` and `incident` are the selectable units. `development` carries the development lifecycle and its skills; `incident` carries the incident handling rules (`.aicore/core/knowledge/incident-handling.md`), the incident skill, the diagnostic catalogs and the escalation policy. The incident handling rules reach OpenCode through the merged `instructions` list and Cursor as `.cursor/rules/incident-handling.mdc`.

A repeatable `--unit` on `sync`, `apply` or `init` selects them, and `check` accepts it too. Naming no unit keeps the destination's recorded selection; an inventory that records none receives both, so an installation made before units existed keeps its behaviour. The desired set is the baseline plus the selected units, minus the destination's `exclude` entries. The selection is written with the installation as `units: [development]` in the inventory, and a full selection writes no `units` key. `check` names the units it verified in its success line.

Narrowing an existing installation retires the paths the removed unit leaves, by the same planned deletion and confirmation as any other retirement, and removes their paths from destination OpenCode instructions. The baseline and development documents name no incident-unit resource, so a development-only destination carries zero incident mentions with no incident instruction and no `.cursor/rules/incident-handling.mdc`. Choosing `incident` without `development` is permitted but is not a supported combination: the incident skill reads development rules, and the baseline documents and workflow route development work to development skills an incident-only selection does not carry.

## Lifecycle

One path's operation follows three facts — managed, desired, exists:

| Managed | Desired | Exists | Operation                         |
| ------- | ------- | ------ | --------------------------------- |
| yes     | yes     | yes    | update                            |
| yes     | yes     | no     | create                            |
| yes     | no      | yes    | delete                            |
| yes     | no      | no     | none                              |
| no      | yes     | no     | create                            |
| no      | yes     | yes    | collision (adopt on confirmation) |
| no      | no      | either | ignore                            |

A retired path that is already absent needs no operation; the inventory entry goes with the completed retirement.

## Collision adoption

Every path the run must consider is classified before the first write. All detectable collisions are collected, not just the first.

When collisions exist, the run lists the existing files and asks whether to adopt them. A list at or below the configured threshold is shown in the terminal; a longer list is written in full to `.aicore/sync-report.md` and the terminal names that path and the count. Confirming replaces each file with the Core version and records those paths as Core-owned; declining, or a run with no terminal, writes nothing and leaves the files and the inventory unchanged. The report prescribes no repair procedure, invokes no agent and asks for no history investigation.

## Retiring files

A managed path the distribution no longer contains is a planned deletion. The run prints the exact list and asks; an accepted answer deletes those files, a declined answer stops the run with every file and the inventory unchanged. A run with no terminal deletes nothing and reports the paths.

## Commands

```bash
# One command: create, update, retire and report. --unit is repeatable.
pnpm aicore sync [--target <path>] [--editor <opencode|cursor>] [--unit <development|incident>]...

# The same engine, with explicit roots.
pnpm aicore apply --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...
pnpm aicore init  --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...

# Read-only: presence and inventory consistency for the recorded (or named) units.
pnpm aicore check --source <dir> --destination <dir> --bindings <file> [--unit <unit>]...
```

`apply` and `init` perform the same operation; `init` is retained for the first run on a destination that holds no inventory yet. `check` writes nothing: it reports a missing desired path or a managed path the distribution no longer contains. It does not compare content.

The tool never runs Git. It distributes the files of the checkout it is given.

## Exit contract

| Exit | Meaning                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------- |
| 0    | the run applied, or `check` reports `current`                                                     |
| 1    | drift, a declined adoption, a declined deletion, a missing managed file or a write-time I/O error |
| 2    | malformed input: bindings, clearance, an editor this build rejects, or a unit it does not offer   |

## Operator boundary

The operator runs the tool and reads its report. Do not hand-edit a distributed file: the next run replaces it. Do not hand-edit the destination's inventory to bypass an adoption question or a deletion: the adoption question means a project file occupies a path the distribution wants, and the destination decides whether to replace it.

A declined run is a complete handoff: the output names every affected path.

## Scope

Ordinary files and directories only. A link in the source is never followed or delivered; a managed destination target that is a link or a non-regular file is refused before any write; a target that resolves outside the destination or aliases the source tree is refused. This is a guard against unsafe writes, not link support.

## Troubleshooting

- **Adoption declined (exit 1).** Existing files occupy desired paths and the answer was no or there was no terminal. Nothing was written. Re-run and accept, or move the files yourself.
- **Deletion declined (exit 1).** The run stopped before deleting; every file and the inventory are unchanged. Re-run and accept, or remove the paths yourself.
- **Missing managed file (exit 1, `check`).** The distribution wants a path that is absent. Run `apply` to recreate it.
- **Managed path no longer distributed (exit 1, `check`).** The inventory still owns a path the distribution dropped. Run `apply` to retire it.
- **Write-time I/O error (exit 1).** The filesystem refused an operation; nothing is claimed current. Fix the cause and run `check`, then `apply`.
