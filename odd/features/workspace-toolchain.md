# Workspace toolchain

AICore's monorepo runtime, dependency-catalog, dependency-review and TypeScript test-runner contract: one authoritative Node.js declaration enforced locally and in CI, one workspace catalog without version drift, single-install workspace package coverage, pre-install dependency review, and one Vitest runner across all TypeScript suites.

**Status:** achieved

## Requirements

- [x] R1 — The Node.js runtime this repository supports is declared once, in the root manifest, and no other package manifest declares it.
- [x] R2 — An installation performed under a Node.js version outside the declared support range fails, rather than continuing with a warning.
- [x] R3 — Continuous integration installs the runtime declared in the root manifest, and no workflow repeats that version as a literal.
- [x] R4 — A third-party dependency used by more than one workspace package, a distributed skill package included, has exactly one version declaration, held in the workspace catalog, and each package references it instead of restating it.
- [x] R5 — A workspace package that restates a catalogued version fails verification with a message naming the package and the dependency.
- [x] R6 — Every workspace package is installed by the single workspace installation, has no lockfile of its own, and is covered by the recursive workspace commands without a special-case invocation.
- [x] R7 — Continuous integration runs the repository's verification gates on the runtime declared in the root manifest, so the declared toolchain is enforced where the code is integrated and not only on a developer machine.
- [x] R8 — The Node.js type definitions describe the oldest runtime the root manifest claims to support, and verification fails when their version line diverges from that floor.
- [x] R9 — A dependency-surface change is reviewed against integrity, approved source, licence, advisories and install-time execution before installation, and that review never authorizes the installation itself.
- [x] R10 — TypeScript test suites execute under Vitest, and no suite mixes it with another runner.
- [x] R11 — Assertions in TypeScript test suites use Vitest's own expectation matchers rather than a second assertion library.
- [x] R12 — Every TypeScript test file obtains its test API from Vitest explicitly, so no test depends on ambient globals.
- [x] R13 — Doubled collaborators in TypeScript tests use the mocking facility the applicable TypeScript testing guide requires.
- [x] R14 — A package's TypeScript test suites remain runnable from that package alone, without a repository-root command.
