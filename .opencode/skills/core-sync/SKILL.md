---
name: core-sync
description: "Distribute exclusively Core-owned files from a source checkout into a destination at a pinned revision: create, update, recreate and retire whole files, detect ownership collisions before any write, and report a blocked run in a destination-local document. Never interprets or compares distributed content. Use when delivering shared rules, skills, agents or documents to a project, when retiring a distributed file, or when a synchronization reports an ownership collision."
license: MIT
compatibility: opencode
metadata:
  author: Philip Perez Castro
  version: 3.0.0
---

## What I do

Deliver the destination's Core-owned files from a pinned source revision and keep its managed-path inventory current. Every distributed file is exclusively Core-owned; every file the distribution does not manage belongs to the destination and is never read for a decision, overwritten or deleted.

The engine is content-agnostic. It copies bytes, creates what is missing, retires what left the distribution, and refuses to touch a path a destination already owns. It does not compare historical versions, detect local edits, merge content, consult Git or reconstruct earlier files.

**One documented merge exception.** The OpenCode configuration `.opencode/opencode.jsonc` is delivered by top-level key merge: source keys win, destination-only keys survive, and the `mcp` key merges by server name so destination-only servers persist and a same-named server is source-wins. Every other distributed path is whole-file.

**Framing, not interpretation.** A cleared row may declare a delivery `format` for one editor. `verbatim` is the default; `cursor-rule` writes the same source bytes behind `---\nalwaysApply: true\n---` so a Cursor destination loads the file as an always-on rule, which is how its contract and rules arrive. The engine prepends that fixed prefix and never reads, parses or compares the payload.

## Ownership and inventory

- The source's `distribution-clearance.json` decides what ships. Only cleared paths are delivered; dependency installation directories, the version-control directory and interpreter caches never join a set.
- The destination's `.aicore/core.yaml` records the managed paths and the pinned revision. It records **ownership, not existence**: a managed path that is absent is recreated only while the distribution still wants it.
- A path the inventory does not own is a project file. It is never adopted automatically, and a path outside both the inventory and the distribution is never touched.

## Lifecycle

One path's operation follows three facts — managed, desired, exists:

| Managed | Desired | Exists | Operation |
| ------- | ------- | ------ | --------- |
| yes     | yes     | yes    | update    |
| yes     | yes     | no     | create    |
| yes     | no      | yes    | delete    |
| yes     | no      | no     | none      |
| no      | yes     | no     | create    |
| no      | yes     | yes    | collision |
| no      | no      | either | ignore    |

A retired path that is already absent needs no operation; the inventory entry goes with the completed retirement.

## Collision preflight

Every path the run must consider is classified before the first write. All detectable collisions are collected, not just the first.

When any collision exists: nothing is created, updated, recreated or deleted; no project-owned file is modified; the inventory is not written; the run writes one report at `.aicore/sync-report.md` and its output names that path. The report lists every collision with its exact path and the factual reason, and confirms that no distribution operation began. It prescribes no reconciliation phase, invokes no agent and asks for no history investigation — resolving the named paths is the destination's decision.

## Retiring files

A managed path the distribution no longer contains is a planned deletion. The run prints the exact list and asks; an accepted answer deletes those files, a declined answer stops the run with every file and the inventory unchanged. A run with no terminal deletes nothing and reports the paths.

## Commands

```bash
# One command: create, update, retire and report.
pnpm aicore sync [--target <path>] [--editor <opencode|cursor>] [--source-revision <40-hex>]

# The same engine, with explicit roots.
pnpm aicore apply --source <dir> --destination <dir> --bindings <file> --source-revision <40-hex>
pnpm aicore init  --source <dir> --destination <dir> --bindings <file> --source-revision <40-hex>

# Read-only: presence, inventory consistency and the pinned revision.
pnpm aicore check --source <dir> --destination <dir> --bindings <file> --source-revision <40-hex>
```

`apply` and `init` perform the same operation; `init` is retained for the first run on a destination that holds no inventory yet. `check` writes nothing: it reports a missing desired path, a managed path the distribution no longer contains, or a pinned revision other than the requested one. It does not compare content.

The source revision is supplied by the operator or the environment; the tool never runs Git.

## Exit contract

| Exit | Meaning                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------- |
| 0    | the run applied, or `check` reports `current`                                                     |
| 1    | drift, a blocked collision, a declined deletion, a missing managed file or a write-time I/O error |
| 2    | malformed input: bindings, clearance, markers, revision syntax, or an editor this build rejects   |

## Operator boundary

The operator runs the tool and reads its report. Do not hand-edit a distributed file: the next run replaces it. Do not hand-edit the destination's inventory to bypass a collision or a deletion: the collision means a project file occupies a path the distribution wants, and the destination decides what to do with it.

A blocked run is a complete handoff: the report names every affected path.

## Scope

Ordinary files and directories only. A link in the source is never followed or delivered; a managed destination target that is a link or a non-regular file is refused before any write; a target that resolves outside the destination or aliases the source tree is refused. This is a guard against unsafe writes, not link support.

## Troubleshooting

- **Ownership collision (exit 1).** The named path exists and the inventory does not own it. Move, rename or delete that file deliberately, then run again. Nothing else was written.
- **Deletion declined (exit 1).** The run stopped before deleting; every file and the inventory are unchanged. Re-run and accept, or remove the paths yourself.
- **Missing managed file (exit 1, `check`).** The distribution wants a path that is absent. Run `apply` to recreate it.
- **Managed path no longer distributed (exit 1, `check`).** The inventory still owns a path the distribution dropped. Run `apply` to retire it.
- **Revision drift (exit 1).** The pinned revision differs from the requested one. Run `apply` with the intended revision.
- **Write-time I/O error (exit 1).** The filesystem refused an operation; nothing is claimed current. Fix the cause and run `check`, then `apply`.
