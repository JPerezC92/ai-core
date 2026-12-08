# MCP server launch

The command form this repository registers for every local MCP server, and the documentation that keeps that form portable. A registration is the single configured command an editor starts over stdio; its form decides whether the server starts on the platform the checkout runs on.

**Status:** not started

## Requirements

- [ ] R1 — Every MCP server this repository registers starts from the same configured command form on Linux and on Windows, including the servers whose package is resolved through `npx`, where the platform shim differs.
- [ ] R2 — A registration names the program to execute and its arguments, and never prefixes a platform shell (`cmd /c`, `sh -c`, `powershell -Command`) in front of that program, because the editor resolves a platform shim itself and a shell that exists on one platform does not exist on the other.
- [ ] R3 — The portable form, the reason for it and the failure a shell prefix produces are documented where a person editing a registration reads: the tooling provisioning owner and the adoption documentation.
