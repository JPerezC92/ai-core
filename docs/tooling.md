# Portable MCP tooling setup

This guide provides checkout-local setup instructions for **this AICore source**, not test evidence or authorization to provision before the required review gates.

**What the tracked `.opencode/opencode.jsonc` configures:** `chrome-devtools`, `memories`, `qmd`, `context7` (Context7 uses `{file:../.secrets/context7-api-key}`), `astgrep`, and `semgrep`. Configuration does not establish that a server is connected. Memories uses OpenCode's default Code Mode rather than direct native-tool exposure; catalog entries, discovery and server instructions still consume context. Its database and QMD's index are machine-local, not distributed repository data.

**What ships on OpenCode enrollment:** `chrome-devtools`, `memories`, `qmd`, `context7`, `astgrep`, and `semgrep`. QMD remains disabled in this source checkout; its index is unchanged and its stale renamed path and model-load failure remain unresolved. The shipped `qmd` registration is disabled, and its `--index` argument is retargeted to the destination project name during merge, so an existing destination QMD entry is replaced on synchronization. Destinations must not receive launch commands under `.opencode/tooling/`. The shared npm CLI launcher lives at `.aicore/core/tooling/mcp/launch-npx-cli.mjs` and ships as baseline shared tooling to every destination. Cursor enrollment ships no MCP configuration.

**Portable analysis launchers.** `astgrep` is `uvx --from git+https://github.com/ast-grep/ast-grep-mcp@149e20d47bb7125fb0c1451feea2f48a98742034 ast-grep-server`. That MCP is still the official experimental Python server; destinations need `uv` and the Rust `ast-grep` CLI on `PATH` (`sg` is not an accepted substitute). `semgrep` is `uvx --from semgrep==1.182.1 semgrep mcp` with `SEMGREP_SEND_METRICS=off` and `OTEL_SDK_DISABLED=true`. That is the official Semgrep CLI MCP, not a Node rewrite of the engine. First `uvx` run needs network.

The `npx` servers need `fnm` on `PATH`, Node.js `24.24.0` already installed through `fnm`, and network access on first use while `npx` downloads its packages. They run the shared launcher at `.aicore/core/tooling/mcp/launch-npx-cli.mjs` through OpenCode's config-directory-relative `{file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs}` substitution, so OpenCode can start from the checkout root or a subdirectory. The prefix is fixed, not detected automatically: without `fnm` both registrations fail as an absent executable, and without that version `fnm` reports it is not installed rather than installing it. There is no separate provisioning step and no `.opencode/tooling/` Python project.

## External Rust prerequisite

Install the Rust ast-grep CLI version `0.51.0` with an approved platform-appropriate method, and make `ast-grep` available on `PATH`. Verify before starting its MCP server:

```text
ast-grep --version
```

The reported version must be `0.51.0`.

## Launch and privacy boundaries

Use this checkout's tracked OpenCode configuration, without embedding machine-specific executable paths. The repository root carries no Python project.

**One launch form for every platform.** A local MCP registration names the program to execute and its arguments, never a platform shell prefix: `["npx", "-y", "<package>@<version>", …]`, `["uvx", …]`, `["node", "<script>", …]`, and for `chrome-devtools` and `memories` `["fnm", "exec", "--using=24.24.0", "node", "--input-type=module", "-e", "{file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs}", "--", …]`. Never prefix a platform shell — no `cmd /c`, `sh -c` or `powershell -Command`. A plain `npx` on Windows is a `.cmd` shim that a plain spawn cannot execute; OpenCode launches a plain registration through `cross-spawn`, which resolves that shim and re-launches it as `cmd.exe /d /s /c "<escaped command line>"`, while on Linux the same registration spawns the executable directly. A `cmd /c` prefix therefore starts on Windows only and fails on Linux with `cmd` not found, which is the defect this rule prevents. `fnm exec` spawns its child directly and cannot spawn the Windows `.cmd` shim, so the two npm-published registrations reference the shared launcher at `.aicore/core/tooling/mcp/launch-npx-cli.mjs` through OpenCode's `{file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs}` substitution with the fnm-selected Node. OpenCode resolves `{file:...}` relative to the configuration file's directory rather than the launch directory, so the short reference works from the checkout root and from subdirectories. The launcher runs npm's `npx-cli.js` directly, keeps both commands short and identical on both platforms, forwards arguments and signals, and is cleared as baseline shared tooling to every destination. Check a registration by starting it and completing an MCP `initialize` exchange, never by reading only the entry.

**Pinned Node.js through fnm.** `chrome-devtools` and `memories` launch npm's `npx-cli.js` through `fnm exec --using=24.24.0 node --input-type=module -e {file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs} -- …`, because npm rejects a Node.js runtime outside the root manifest's `devEngines.runtime.version` and `fnm exec` cannot spawn the Windows `.cmd` shim. The launcher selects the npm CLI inside the Node installation `fnm` selected (`node_modules/npm/bin/npx-cli.js` on Windows, `../lib/node_modules/npm/bin/npx-cli.js` on Linux) with `process.platform`; OpenCode expands the `{file:...}` reference relative to `.opencode/opencode.jsonc`, so its working directory does not affect resolution. OpenCode needs `fnm` on `PATH`, Node.js `24.24.0` already installed, and network access on first use. The prefix is fixed; nothing detects or selects another version manager. `memories.environment` also sets `SHARP_IGNORE_GLOBAL_LIBVIPS=1` so `sharp` ignores a system `libvips` and uses its prebuilt binary instead of attempting a local build, without skipping the `sharp` install or disabling it. A destination that uses another manager substitutes the leading launcher in both commands in its own distribution source, for example `["mise", "exec", "node@24.24.0", "--", "npx", …]`; that substitution was tested during synchronization, not by launching with `mise`, and a different required version pin may need another version. Because `mcp` merges by server name and a same-named server is source-wins, the next synchronization overwrites both adapted commands; never edit a managed destination or change the synchronization mechanism.

**What the automated check establishes.** `scripts/verify-mcp-launch.mjs` runs on GitHub-hosted Windows and Linux runners for every pull request and every branch push. Each job prepares an isolated `fnm` in the runner's temporary directory, installs the Node.js version declared in the root manifest through it, and gives the verifier an empty npm cache so the first launch is cold. The check rejects any registration that prefixes a platform shell directly or behind `fnm exec`, requires every `fnm exec` prefix to select the manifest version, requires both `chrome-devtools` and `memories` to be present and launched through the manifest-pinned `fnm exec --using=<version> node --input-type=module -e {file:../.aicore/core/tooling/mcp/launch-npx-cli.mjs} --` launcher, and completes one real MCP `initialize` exchange with each without omissions. It expands `{file:...}` relative to the config directory as OpenCode does, starts each server from the verifier's actual working directory, and also repeats the check with the verifier invoked from `docs/` against `../.opencode/opencode.jsonc`, so that pass exercises the subdirectory working directory. It does not exercise the `uvx` launchers or arbitrary `node` registrations: those depend on the provisioning above rather than on the launch form, so the check reports them as not exercised and never as started. Provisioning belongs to the machine the checkout runs on, not to this repository, so each reader satisfies the prerequisites above in their own environment.

Keep the existing privacy controls unchanged: the `memories` server sets `MEMORIES_SKIP_POSTINSTALL=1`, which suppresses its own global-guidance bootstrap; the disabled `qmd` registration sets `npm_config_ignore_scripts=true`; Semgrep uses `SEMGREP_SEND_METRICS=off` and `OTEL_SDK_DISABLED=true`. `memories` deliberately does **not** set `npm_config_ignore_scripts`: version 0.7.9 declares `sharp ~0.34.5` directly, and that version obtains its native binary through an install script. Suppressing dependency scripts therefore leaves the server without a loadable module, and it fails to start on any machine whose package cache is cold. Locking dependencies is not a vulnerability-cleanliness claim.

## Lint and format

One formatter and one linter cover the whole checkout, installed once at the workspace root. Every package is a workspace member, so the single install reaches all of them and both tools read every file by path and resolve each file's own `tsconfig.json`.

**One install covers every package.** The root `pnpm install` installs every workspace member, so type-aware linting and `typecheck` need no second provisioning step.

| Concern                | Tool              | Pinned version |
| ---------------------- | ----------------- | -------------- |
| Formatting             | `@biomejs/biome`  | `2.6.8`        |
| Linting                | `oxlint`          | `1.93.0`       |
| Type-aware lint engine | `oxlint-tsgolint` | `7.0.2007`     |

Every pin is old enough to clear pnpm's default 24-hour release-age gate, so `pnpm-workspace.yaml` carries no `minimumReleaseAgeExclude` exemption. Do not add one to adopt a fresher release; wait for it to age instead.

```text
pnpm format          # rewrite the tree with Biome
pnpm format:check    # read-only: report files that are not formatted
pnpm lint            # oxlint, type-aware, both source trees
pnpm lint:fix        # oxlint with mechanical fixes
pnpm typecheck       # tsc in every workspace package
pnpm verify          # format:check + lint + typecheck; never writes
pnpm verify:full     # verify, then every package's test suite and the CLI end-to-end suite
```

**`.editorconfig` is the single source of indentation.** The canonical statement of that contract is the distributed template at `.aicore/core/tooling/editorconfig`; this root file is its operational copy, and the two must stay byte-identical. TypeScript and JavaScript use real tab characters at four columns; JSON, JSONC, YAML and Markdown use two spaces; Markdown keeps trailing whitespace because two trailing spaces are a hard line break. The shared formatting rules themselves — line width, quote style, semicolons, the Markdown parser and formatter options, and the formatter's VCS and scope behaviour — live in the canonical base at `.aicore/core/tooling/biome.base.json`, which declares `formatter.useEditorconfig: true` and which this repository's `biome.json` consumes through `extends` before declaring its own scope. Neither file declares `indentStyle`, `indentWidth` or `lineEnding`, because a value there takes precedence and would silently desynchronize the two; that absence is the whole guarantee, so it remains an invariant. EditorConfig has no include mechanism, so the template reaches a destination as a file to copy rather than as an inherited configuration.

**Markdown is formatted, with two safeguards.** `markdown.parser.frontmatter` is explicitly `true`; when it is left at its `false` default Biome does not recognize YAML frontmatter and reflows the block as prose, which flattens nested keys and destroys the document's metadata. `markdown.formatter.formatEmbeds` is explicitly `false`, so fenced code and frontmatter are preserved byte-for-byte instead of being re-indented by their own language formatter.

**Scope is declared, not subtracted.** `files.includes` is `["**"]` and carries no negation, so every tracked file is in the formatter's scope and no file is excused by path. `output/` and `.secrets/` are gitignored and stay out of the tree through `vcs.useIgnoreFile`. pnpm's lockfiles need no exclusion: Biome does not process a file named `pnpm-lock.yaml` at any depth (verified over the one tracked lockfile), and `pnpm-workspace.yaml`, which Biome does process, is already format-stable.

**ODD change records are outside the Markdown formatter's scope.** One `overrides` entry sets `markdown.formatter.enabled: false` for `odd/tasks/**/*.md`, because a change record's job includes quoting the user's request verbatim and Biome 2.6.8 damages that content. Measured on copies of the affected records with this repository's own `.editorconfig` and `biome.json`: on a record whose verbatim quotation contains a quote-marker-only line directly after a heading inside a blockquote nested in a list item, each `--write` pass adds two more spaces of indentation to that line, so three passes produce three different files and `format` still exits 1; on two other records a single pass converges only by deleting 21 and 26 blank lines from inside the quotation. No configuration option reaches either defect — the Markdown formatter exposes `enabled`, `formatEmbeds`, `indentStyle`, `indentWidth`, `lineEnding`, `lineWidth`, `proseWrap` and `trailingNewline`, none of which governs blockquote idempotency or blank-line retention inside a quotation. Scope is therefore the only lever, and it is applied to the class of document that quotes requests rather than to individual files.

**Markdown stays formatted everywhere else.** `odd/features/`, `docs/`, the skills and every other Markdown surface remain in the formatter's scope and are checked by `format:check`. A durable feature file states requirements in its own words rather than quoting a request, so it carries no verbatim content for the formatter to damage.

**Change records are validated structurally instead.** Because the formatter no longer touches `odd/tasks/`, the ODD validator is the structural gate on those documents: it rejects an unbalanced code fence, and every rule that reads a record — its title and header metadata, its Specs, Tasks and Log entries, its Log-identifier ordering, its Close entry, its user-cancellation authorization, its superseded-record obsolescence explanation, its placeholders and its retirement eligibility — reads only text outside fenced blocks. A record whose fence never closes fails validation rather than rendering its Log as code. See `.agents/skills/odd-workflow/SKILL.md` for the validator's contract.

**These files are distributed.** `.editorconfig`, `biome.json`, `.oxlintrc.json` and the six project `tsconfig.json` files are this repository's own consumption of the shared tooling standard in `.aicore/core/tooling/`, which is cleared for distribution with its adoption contract. Each of those project files extends a canonical file and keeps only what it owns: the formatter's scope, the linter's non-inheritable settings, and each project's inclusion paths. A destination receives the canonical files and decides for itself, under the adoption contract, whether and when to consume them; receiving them installs nothing and changes no project configuration.

**Scope of the lint rules.** `import/no-relative-parent-imports` is enforced across both source trees (`cli/**`, `.agents/skills/**`), and it is the only mechanical check of this convention: it enforces the parent-traversal prohibition and nothing else. Outside it, each tree resolves a cross-directory import through the package's own `#`-prefixed Node subpath import map declared in its `package.json` — the mechanism Node ESM, `tsc` and Vitest all honour without extra configuration or dependencies — or through a relative specifier into a child directory of the importing module's own directory. `typescript/unbound-method` is disabled for test files, where `expect(port.method)` is a legitimate reference to an unbound method.

`pnpm lint` reports no errors and no warnings. Nine warnings that the adoption first surfaced — six `no-misused-spread` in the validators that iterate string code points, and three `no-base-to-string` where a value is stringified into a message — were corrected rather than suppressed or written around; the fixes changed validation behavior or message content, so they were delivered as a separate, behavior-bearing change outside the mechanical formatting slice.

## TypeScript module resolution and imports

This section is AICore's own binding for the mechanism the distributed guides leave to the project. The rules themselves live in `.aicore/core/architecture/implementation/stacks/typescript/scripts.md` → `## Imports and language conventions` and the common contract it cites; this document does not restate them.

Two source trees are covered: `cli/aicore` and `.agents/skills/*`.

- Each tree executes TypeScript directly: `module` and `moduleResolution` are `NodeNext`, with `noEmit` and `allowImportingTsExtensions`.
- Each package declares its aliases in its own `package.json#imports` using the extensionless-key form, for example `"#domain/*": "./src/domain/*"`.
- No tree declares `paths` or `baseUrl`.

### What is mechanically enforced

`tsc` under `NodeNext` is the real check: it validates each `imports` map, rejects an extensionless or wrongly extended specifier, and refuses a package specifier that the dependency's `exports` does not publish. `import/no-relative-parent-imports` adds the `../` prohibition only; no lint rule can express the preference between an alias and a permitted child-directory relative specifier, so that part of this standard is a convention the reviewer enforces, not a check the toolchain performs.

A monorepo task orchestrator is not a module resolver and adds no requirement here: package boundaries, declared dependencies and `exports` are what make a workspace resolvable. Cache and ignore-file configuration are operational concerns of whichever orchestrator a project selects, not part of this standard.
