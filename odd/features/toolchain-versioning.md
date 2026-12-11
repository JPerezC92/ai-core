# Toolchain versioning

AICore keeps one authoritative declaration of the Node.js runtime it supports and one authoritative version for each third-party dependency its workspace packages share, so a version never has to be read from, or corrected in, more than one place. Distributed skill packages resolve those same versions from the catalog, and the runtime floor is declared once, at the root.

**Status:** achieved

## Requirements

- [x] R1 — The Node.js runtime this repository supports is declared once, in the root manifest, and no other package manifest declares it.
- [x] R2 — A distributed skill package resolves its shared dependency versions through the workspace catalog, and a receiving project declares both those catalog entries and its own runtime floor, listing the skill as a workspace member.
- [x] R3 — An installation performed under a Node.js version outside the declared support range fails, rather than continuing with a warning.
- [x] R4 — Continuous integration installs the runtime declared in the root manifest, and no workflow repeats that version as a literal.
- [x] R5 — A third-party dependency used by more than one workspace package, a distributed skill package included, has exactly one version declaration, held in the workspace catalog, and each package references it instead of restating it.
- [x] R6 — A workspace package that restates a catalogued version fails verification with a message naming the package and the dependency.
- [x] R7 — The MCP server package under `mcp-servers/` is installed by the single workspace installation, has no lockfile of its own, and is covered by the recursive workspace commands without a special-case invocation.
- [x] R8 — Version upgrades are delivered as separate reviewable units per behaviour, with major-version upgrades never mixed into a patch or minor refresh.
- [x] R9 — Continuous integration runs the repository's verification gates on the runtime declared in the root manifest, so the declared toolchain is enforced where the code is integrated and not only on a developer machine.
- [x] R10 — The Node.js type definitions describe the oldest runtime the root manifest claims to support, and verification fails when their version line diverges from that floor.
