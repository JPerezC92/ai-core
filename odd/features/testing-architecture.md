# Testing architecture

The single language-agnostic testing architecture contract governing test levels, centralized organization, approved unit, integration and end-to-end boundaries, cheapest-proving-boundary selection, and canonical test distribution across all supported stacks.

**Status:** partial

## Requirements

- [x] R1 — Exactly three testing levels exist and no additional level is introduced.
- [x] R2 — Every test lives under its test-owning unit's `tests/` directory in the `unit/`, `integration/` and `e2e/` level directories; no test is colocated with production code, no test lives inside a production source tree, and no production file carries an obligation to have its own test.
- [x] R3 — Nested test folders group tests by behavioural target, and no role-named nested folder is mandatory.
- [x] R4 — A backend unit test exercises one application use-case class's `execute()` with its ports mocked and verifies the returned values and returned domain errors; a frontend unit test renders the component with its real hook, mocks the service module rather than the hook module, and verifies user-visible behaviour.
- [x] R5 — A backend integration test exercises one repository adapter against a real isolated database and verifies the raw-record-to-domain-entity mapping; a frontend integration test exercises one service module with `fetch` stubbed and verifies the raw-JSON-to-typed-output mapping and the returned domain errors; a script or CLI integration test exercises one concrete adapter against an isolated dependency appropriate to its responsibility.
- [x] R6 — An isolated parser or loader is an approved unit target only when its responsibility is converting an external representation into domain data, asserting mapping, coercion, extraction and the documented failure behaviour; it authorizes no independent unit test for an arbitrary helper, mapper, entity, value object or production file, and no parser or loader test directory is created.
- [x] R7 — A backend end-to-end test exercises the assembled HTTP application and asserts the HTTP status and the response body contract; a frontend end-to-end test exercises the assembled browser application and asserts page behaviour, user-visible outcomes and the absence of uncaught page errors; a script or CLI end-to-end test exercises the assembled CLI or application entry point and asserts exit status, output and the relevant effects. The framework-specific mechanism of each end-to-end boundary stays in the applicable stack guide.
- [x] R8 — A pure rule module or transformation, or a parser or loader converting an external representation into domain data, is an approved unit-test target only at L1 and L2, without a per-file testing obligation or additional test infrastructure.
- [ ] R9 — The testing architecture satisfies the canonical test-distribution contract using verified behavioural boundaries, without artificial test counts, misleading classification, or loss of unique regression coverage. `EXCEPTION REQUIRED`: `cli/aicore` holds 69 unit, 72 integration and 31 end-to-end cases, so its integration cases outnumber its unit cases.
- [ ] R10 — A test exercises the least expensive boundary that still proves its intended contract. Open for one case: the hermetic `durable-feature-catalog` end-to-end case asserts status derivation that the `odd-workflow` unit cases already prove.
- [x] R11 — Adding or substantially expanding an integration or end-to-end test that performs real external operations requires a concise justification that the cheaper boundary is insufficient.
- [x] R12 — Identical assertions are not repeated across unit, integration, and end-to-end layers unless the different boundary supplies additional regression protection.
- [x] R13 — Critical integration boundaries are not replaced with mocks solely to make tests faster.
- [x] R14 — T10 requires a test-owning unit to create only the level directories that hold tests, so an L1 or L2 unit without integration or end-to-end tests creates no empty `tests/integration/` or `tests/e2e/` folder.
- [x] R15 — T15 draws test data from a factory or shared test-data helper and limits inline literals to simple boundary inputs or expected primitive values, importing closed-vocabulary values from their owning constants or factories rather than retyping them.
- [x] R16 — Under the selected L3 use-case-only rule, L3 unit tests are limited to application use cases and UI units, while parser/loader and pure-rule/transformation unit targets apply only at L1 and L2; every ai-core L3 unit case now runs through an application use case, and pure-rule and parser behaviour is asserted through `execute()` or the assembled CLI.
- [x] R17 — The testing contract and its review history name no retired review roles: the authoring rule names the architecture owners and governing ODD feature owner, and the history names no quality guardian.
