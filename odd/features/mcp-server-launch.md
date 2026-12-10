# MCP server launch

The command form this repository registers for every local MCP server, and the documentation that keeps that form portable. A registration is the single configured command an editor starts over stdio; its form decides whether the server starts on the platform the checkout runs on.

**Status:** partial

## Requirements

- [ ] R1 — Every MCP registration this repository resolves through npm starts from the same configured command form on Linux and on Windows, including where the package manager's executable is a platform-specific shim.
- [x] R2 — A registration names the program to execute and its arguments, and never prefixes a platform shell (`cmd /c`, `sh -c`, `powershell -Command`) in front of that program, because the editor resolves a platform shim itself and a shell that exists on one platform does not exist on the other.
- [x] R3 — The portable form, the reason for it and the failure a shell prefix produces are documented where a person editing a registration reads: the tooling provisioning owner and the adoption documentation.
- [x] R4 — A registration whose launcher needs provisioning beyond the checkout states that prerequisite where the launch rule is documented, so a reader knows what their own environment must provide and can tell that requirement apart from the form the repository guarantees.
