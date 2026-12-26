# Distribution clearance registry

The source-side registry that declares what the Core distributes and which part of the distribution each resource belongs to. It lives at the source root as `distribution-clearance.json` and is read by every synchronization run; nothing outside its cleared set is delivered.

## Shape

```json
{ "schema": 2, "cleared": { "<repo-relative path or directory root>": { "mode": "raw", "unit": "development" } } }
```

`schema` is exactly `2`. Keys are canonical repo-relative POSIX paths; a key ending in `/` is a directory root. Every record declares its `unit`.

## Record kinds

| Kind                  | Key                                                                                                                                              | Record                                                                                                      | Meaning                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Harness configuration | `.opencode/opencode.jsonc`                                                                                                                       | `{"mode": "merge", "unit": "baseline", "omit_mcp_servers": [], "editors": {…}}`                             | the one documented shared-ownership exception; see **Merge exception**                                          |
| Whole-file document   | any individually cleared file                                                                                                                    | `{"mode": "raw", "unit": "development"}`                                                                    | delivered byte-for-byte; the source is authoritative for the entire file and the destination owns no part of it |
| Directory root        | e.g. `.aicore/core/architecture/`, `.aicore/core/tooling/`, `.aicore/core/knowledge/diagnostics/`, `.agents/skills/<name>/`, `.opencode/agents/` | `{"mode": "raw", "unit": "incident"}`                                                                       | every enumerated file under the root is delivered whole, in the root's unit                                     |
| Editor-specific row   | any row carrying `"editors": {…}`                                                                                                                | `{"mode": …, "unit": …, "editors": {"<editor>": {"destination": "…", "format": "…"} \| {"omitted": true}}}` | the row names what each editor receives and where; see **Editor profiles**                                      |

Agent specs are covered by the `.opencode/agents/` directory root: every file under it is delivered whole, and there is no separate persona tier or project-owned part.

A registry field the schema does not define is refused as malformed input rather than silently ignored.

## Distribution units

Every record declares exactly one `unit`, and a record without one, or with a value outside the three below, is refused as malformed input rather than distributed on a guess.

| Unit          | Selectable | What it holds                                                                                                              |
| ------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `baseline`    | no         | the contract, the rules, the workflow owner, the debt policy and the shared tooling                                        |
| `development` | yes        | the development lifecycle: ODD templates, architecture, review, Git and pull-request procedure, and the development skills |
| `incident`    | yes        | the incident handling rules, the incident skill, the diagnostic catalogs and the escalation policy                         |

The unit is declared metadata, not compared content: the engine reads the label and never the payload. `development` carries no dependency on `incident`: no baseline document and no development document names an incident-unit resource, so a destination that takes only `development` receives the baseline and the development content with zero incident mentions. `incident` is not independent of `development`: the baseline documents and workflow route development work to development skills an incident-only selection does not carry, so choosing `incident` alone is permitted by the engine but not supported. `baseline` always travels because those resources are what an enrolled destination needs to run; a selection narrows the optional units and never removes the baseline.

## Unit selection

`sync`, `apply` and `init` accept a repeatable `--unit <unit>` and `check` accepts it too, so a destination can be enrolled and verified for one selectable unit. Naming no unit leaves the destination's recorded selection in force.

- The desired set is the union of `baseline` and the selected units, minus the destination's own `exclude` entries.
- The selection is recorded with the installation, in the destination's own `.aicore/core.yaml` inventory, as `units: [development]`. A full selection writes no `units` key, and an inventory that records none keeps receiving every selectable unit, so an installation made before units existed keeps its behaviour.
- `check` reports the units it verified in its success line — `current (units: baseline, development)` — and never writes.
- A destination's selection is fixed by the run that records it; a later run that names another selection records the new one and plans the exact paths the difference retires.

## Merge exception

`.opencode/opencode.jsonc` is the only shared-ownership row. Its source top-level keys win and destination-only keys survive; the `mcp` key merges by server name, so destination-only servers persist and a same-named server is source-wins. When present, `omit_mcp_servers` names servers that stay in the source document and are never written to or required of a destination. The `instructions` list carries only cleared destination paths the run delivers: any cleared path left out by unit selection or a destination `exclude:` is removed from the destination's `instructions` on merge and comparison, so a narrowed or excluded instruction file leaves no entry behind. The row is delivered to OpenCode only.

## Directory-root expansion

A run enumerates each root and adds every file it holds, except dependency installation directories (`node_modules`), the version-control directory (`.git`), any entry that is not a regular file — symbolic links and junctions included, which are neither followed nor delivered — and interpreter caches (`__pycache__` path parts, `*.pyc` suffixes). Files added under a root later join automatically. A clearance record declares durable ownership, not a file inventory.

## Editor profiles

- `opencode` receives every shared row, its agents under `.opencode/agents/`, and the merged configuration. OpenCode loads the Core contract and rules through the `instructions` list in that configuration, joined by the incident handling rules when the incident unit is installed.
- `cursor` receives the same shared rows and its agents under `.cursor/agents/`; the configuration row is `{"omitted": true}` for it. Cursor loads a rule's own text and never a file a rule points at, so the contract, rules and incident handling rules are cleared with their own destination under `format: "cursor-rule"`, and land as `.cursor/rules/*.mdc`.

A row that declares `editors` names every supported editor exactly once, with either one safe destination path or `{"omitted": true}`.

## References inside distributed content

A distributed document that refers to another distributed document names the target's logical document name and its exact section title — never a filesystem path — whenever the target's destination differs by editor. For example: `agent-rules` → `## Finding disposition (HARD RULE)`.

The document name disambiguates a title that another document also uses, and the title is quoted exactly, including any suffix such as `(HARD RULE)`. A path is valid only in the editor that receives the file at that path, so a projected file is never referenced by path.

## Delivery format

A delivered destination may declare `"format"`:

| Format        | Effect                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `verbatim`    | the default: the source bytes are written unchanged                                                              |
| `cursor-rule` | the source bytes are written behind `---\nalwaysApply: true\n---`, so Cursor loads the file as an always-on rule |

The format is framing, not interpretation: the engine prepends a fixed prefix and never reads, parses or compares the payload. It applies to a single cleared file only; a directory root cannot carry it, and an omitted delivery cannot declare one.

## Validation

A document is valid when `parseClearanceDocument` in `cli/aicore/src/infrastructure/adapters/clearance-document.ts` accepts it: schema exactly `2`; keys unique and safe relative paths; directory-root keys ending in `/`; every record declaring `unit` as `baseline`, `development` or `incident`; every declared editor named exactly once; no unknown field on the document or a record; no `..`, empty, backslash or absolute path component. A present document that fails any rule is refused as malformed input rather than partially used.
