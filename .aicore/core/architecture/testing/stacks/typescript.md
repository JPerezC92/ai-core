# TypeScript testing guide

> **Status:** reference
> **Stack:** TypeScript/TSX; NestJS-style backend and React frontend reference architecture
> **Reviewed:** 2026-10-25 — `testing-architecture-layering`; entity-construction clause 2026-10-30; stale `domain/entities/` factory-import spelling retired in favour of the concept's own domain module (`<concept>.entity.ts`), no `T` ID added, removed or moved 2026-11-05; `architecture-agnostic-fallback` applicability and `T14`/`T24`–`T25` selection wording aligned to the agnostic fallback and the `T22`–`T23` `N/A` set narrowed, no `T` ID added, removed, moved or renumbered 2026-11-06; 2026-11-12 — `T2`/`T4`/`T5`/`T10` applied to the file-organization, unit-test, integration-test and end-to-end sections: centralized root-level `tests/` placement, the approved unit targets, the component-with-its-real-hook boundary, the repository adapter against a real isolated database and the three-phase browser end to end; the three levels, the reference bindings and the observable assertions are unchanged, and no `T` ID was added, removed, moved or renumbered; 2026-11-12 — `T10` clarified to count test-owning units rather than repositories: the single `tests/` directory sits at the unit's own root, which is the repository root for repository-wide tests or the package root for an independently deployable application, and the three levels, no-colocation rule and shared-support convention are unchanged; no `T` ID was added, removed, moved or renumbered; 2026-12-21 — added Scripts/CLI unit, integration and end-to-end boundary coverage, aligned parser and pure-rule unit targets to L1/L2 only, aligned `T10` existing-level folders, propagated `T8` unit > integration > end-to-end distribution and `EXCEPTION REQUIRED` into the body and parity table, and allowed deterministic factories alongside faker; no `T` ID added, removed, moved or renumbered
> **Contract:** `.aicore/core/architecture/testing/architecture.md`

## Applicability and ownership

This guide applies to TypeScript and TSX backend and frontend code and to TypeScript scripts, CLIs and tooling packages that implement the scripts shape (P1–P4). It is a reference architecture: Vitest, supertest, React, React Testing Library, Playwright, and Node.js process execution are reference choices, not destination-wide bindings. A destination owns its package manager, runner, and framework configuration in project-owned files.

It covers the backend use-case, parser, repository, and HTTP entry-point boundaries, the frontend component/hook and service boundaries, and the scripts/CLI operation, parser, pure-rule (L1 and L2 only), adapter, and assembled entry-point boundaries. It does not cover another language, a non-React UI, or a destination-specific framework adapter that has no selected guide.

Apply this guide's mechanisms only to the concerns they cover. Uncovered concerns follow the contract's T24–T25 selection route; they do not inherit React, NestJS, Vitest, or Playwright mechanisms merely because the source is TypeScript. Covered concerns remain bound by their applicable mappings.

A destination may replace the reference tool names, paths, or framework adapters with its own stack. It must preserve the rules this guide cites: `T1`–`T21` and `T24`–`T29`, and it must keep `T24`–`T25` routing an uncovered concern to the contract instead of inheriting this stack's mechanisms. `T22`–`T23` and `T30`–`T36` are declared `N/A` in the parity table below because they govern selection by a reviewer and the authoring of a new guide rather than this guide's content.

## Test pyramid mapping

Concrete instantiation of the contract's three levels and their assertion duty (`T2`–`T5`):

```text
BACKEND                              FRONTEND                         SCRIPTS/CLI
───────────────────────────          ───────────────────────────────  ────────────────────────────
Unit: mock IRepository               Unit: mock Service               Unit (L3): mock port
  test use case execute()              render <Component /> (hook)      test operation execute()

Unit (L1/L2): mock parser library    Service integration: mock fetch  Unit (L1/L2): parser or pure rule
  test one parser mapping              test service methods directly    narrow approved targets only

Integration: real isolated database                                 Integration: temp dir / adapter
  test repository directly                                            test adapter mapping

E2E: supertest + TestDatabaseModule  E2E: Playwright, 3 phases        E2E: assembled CLI entry
```

| Level                     | Target                                                                                                | Collaborators and doubles                                                                                                    | Observable assertion                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Unit — backend            | One use case (L3)                                                                                     | Ports mocked with `MockProxy`                                                                                                | Returned values and returned domain errors           |
| Unit — frontend           | Component with its real hook                                                                          | Service mocked at the service module                                                                                         | Screen output and user-visible behavior              |
| Unit — scripts/CLI        | One application operation (L3)                                                                        | Ports mocked with `MockProxy`                                                                                                | Returned values and returned domain errors           |
| Unit — parser             | One parser (L1 and L2 only; narrow exception)                                                         | External parser library mocked                                                                                               | Mapping, coercion, extraction, and failure behavior  |
| Unit — pure rule          | One pure rule module or transformation with no external representation and no effect (L1 and L2 only) | Nothing doubled; no fixture or harness beyond the unit's existing one                                                        | The calculation or decision returned for each input  |
| Integration — backend     | One repository adapter                                                                                | Real isolated database                                                                                                       | Raw record to domain entity mapping                  |
| Integration — frontend    | One service module                                                                                    | `fetch` stubbed at the transport                                                                                             | Raw JSON to typed output or returned domain error    |
| Integration — scripts/CLI | One adapter: filesystem, client or repository                                                         | Real isolated dependency such as a temporary directory or isolated store; transport stubbed only where it cannot be isolated | Raw external data to domain value                    |
| End to end — backend      | Assembled HTTP entry point                                                                            | Real app with `TestDatabaseModule`                                                                                           | HTTP status and body contract                        |
| End to end — frontend     | Assembled browser entry point                                                                         | Real application and seeded/mutating data                                                                                    | Page behavior and no uncaught page errors            |
| End to end — scripts/CLI  | Assembled CLI entry point                                                                             | Real composition and adapters over isolated temporary data                                                                   | Exit status, `stdout`/`stderr` separation and effect |

**Key rule:** a frontend unit test keeps the hook and component together. Double the service module and never the hook module (`T17`).

**Distribution counting (`T8`).** Count one Vitest `it`/`test` case at the boundary its subject and doubles exercise (parser and pure-rule cases count as unit only where the L1/L2 targets apply), and one Playwright or assembled CLI entry case at end to end. Report per-unit and aggregate counts in `unit > integration > end to end` order, and report a unit whose verified counts break that order as `EXCEPTION REQUIRED` naming the unit, its counts and the reason.

## File organization

- Every test lives under its test-owning unit's single `tests/` directory — the repository root for repository-wide tests, or the package root for an independently deployable application — in only the level directories it actually has tests for, drawn from `tests/unit/`, `tests/integration/` and `tests/e2e/` (`T10`). No test file sits beside an implementation file, no `__tests__` directory lives inside a production module, and no test file lives under a source tree.
- Nested folders inside a level directory group tests by behavioural target and are chosen per project; this guide mandates none, and a role-named folder such as `parsers/`, `entities/`, `value_objects/` or `hooks/` is neither required nor approved as a level (`T10`).
- Backend and scripts/CLI use-case unit specs: `*.use-case.spec.ts`, one application operation class with its ports doubled (L3).
- Backend and scripts/CLI parser unit specs (L1 and L2 only): `*.parser.spec.ts`, one parser with the external parser library doubled.
- Pure rule unit specs (L1 and L2 only): `*.spec.ts`, one pure module or transformation with no external representation and no effect, exercised with nothing doubled (`T2`).
- Backend repository integration specs: `*.repository.integration.spec.ts`, one repository adapter against a real isolated database.
- Scripts/CLI adapter integration specs: `*.integration.spec.ts`, one filesystem, client or repository adapter against a real isolated dependency.
- Frontend component unit specs: `*.spec.tsx`, one component with its real hook and the service module doubled.
- Frontend service integration specs: `*.service.integration.spec.ts`, one service module with `fetch` stubbed at the transport.
- Backend and scripts/CLI end-to-end specs: `*.e2e-spec.ts` under `tests/e2e/`.
- Frontend browser specs: phase files under `tests/e2e/` — `smoke.spec.ts` for the smoke phase and `{module}.spec.ts` for the seeded-data and data-mutation phases.
- One behavior per `.spec.ts`, `.spec.tsx`, `.integration.spec.ts`, or `.e2e-spec.ts` file, and one per `describe` group inside it; a file or group holding several behaviors is a violation and is split by behavior (`T11`).
- File length never triggers that split, and a cohesive single-behavior file stays whole however long it grows (`T12`).

## Unit tests

### Backend and scripts/CLI use case

- Instantiate the use case directly with its mocked port: `useCase = new XUseCase(repository)`.
- Call `useCase.execute()` directly. Do not go through HTTP, a NestJS application, or a CLI entry point.
- Mock the port with `MockProxy<IRepository>` from `vitest-mock-extended`; do not use `vi.fn()` or a manual mock.
- For a backend use case, assert returned domain errors as returned values:

```typescript
expect(DomainError.isDomainError(result)).toBe(true);
expect(result).toBeInstanceOf(TaskNotFoundError);
```

- For a scripts/CLI operation, assert the returned error's discriminated `code` when the result is a discriminated record, or `toBeInstanceOf` when the operation returns error classes (`T3`); do not apply the backend `DomainError` check to a record-style script result.
- Do not use `expect(...).toThrow()` on a returned business error; match the returned value as above (`T3`).
- Do not create `*.controller.spec.ts` files. A Nest controller only binds transport to the use case, so its HTTP contract is asserted at the end-to-end level and a controller unit test would duplicate it (`T8`).
- For a scripts/CLI package at L3, the use-case unit is the application operation class with its ports doubled; a CLI command handler, argv parser or entry module is an Interface boundary, never an independent unit target, and its exit status and output are asserted at end to end (`T2`, `T8`).

### Backend and scripts/CLI parser (L1 and L2 only)

- This narrow exception applies only at L1 and L2 and is not an approved unit target at L3 (`T2`).
- Mock the external parser library with `vi.mock('xlsx', ...)`; no real spreadsheet file is required for a unit test.
- Cover field mapping, type coercion such as string to number, hyperlink extraction, and the documented error for an empty file.
- Call `vi.clearAllMocks()` in `beforeEach`.

### Pure rule (L1 and L2 only)

- At L1 and L2 only, exercise one pure rule module or transformation directly with nothing doubled, asserting the calculation or decision it returns for each input (`T2`). No fixture or harness beyond the unit's existing one is required.

### Frontend component and hook

- Mock the service module with `vi.mock('service-path')`; never mock the hook module.
- Use `MockProxy<typeof service>` from `vitest-mock-extended`. `vi.mocked()` or a manual cast is a violation.
- Render the component with `renderWithQueryClient(<Component />)`, not raw `render()`.
- Do not use `renderHook()` to test the hook in isolation. The hook is exercised through the component.
- Assert screen output with `screen.findByText(...)`, `screen.getByRole(...)`, or an equivalent user-visible query.
- Use the module factory (`{feature}.factory.ts`) for mock data; do not construct hardcoded inline objects in each test.

## Integration tests

### Backend repository

- Use `createTestDatabase()` and `migrateTestDatabase()`; do not add NestJS application overhead (`T4`).
- Instantiate the repository directly with the database: `repository = new XRepository(db)`.
- Do not use `Test.createTestingModule()`.
- Verify the transformation pipeline: raw database insert, repository method, domain entity output.
- Verify defaults, null handling, and that `findById` returns `null`, not throws, for a missing identifier.
- Use `beforeAll` for database setup. Add `beforeEach` and `deleteAll()` only when a test needs a clean slate.
- Do not use `MockProxy` at this level; use the real database.

### Frontend service

- The service's real dependency is a remote HTTP service that cannot be isolated in an integration test, so its transport is stubbed at that boundary (T4); this level proves the raw JSON to typed output mapping and the returned domain errors, not a live server.
- Stub `fetch` with `vi.stubGlobal('fetch', mockFetch)`; do not mock API-client internals.
- Call `vi.unstubAllGlobals()` and `vi.clearAllMocks()` in `afterEach`.
- Call the service methods directly, for example `const result = await featureService.getAll()`.
- On the happy path, verify raw JSON to typed output.
- A documented business-failure response maps to a returned typed domain error. Use the actual response contract and factory; a rejected network call is not evidence of a business failure (`T6`).
- A transport exception remains an exception, not a `FeatureServiceError` value. Use the test factory's boundary error and assert rejection identity (`T7`):

```typescript
mockFetch.mockRejectedValue(boundaryError);
await expect(featureService.getAll()).rejects.toBe(boundaryError);
```

### Scripts/CLI adapters

- Exercise one infrastructure adapter across its boundary: a filesystem loader or writer against a temporary directory (`fs.mkdtemp` under `os.tmpdir()`, removed in `afterEach`), a repository against an isolated store, or an HTTP client against a controlled local dependency (`T4`).
- Stub only the transport of a capability whose dependency cannot be isolated; never mock the adapter under test (`T17`).
- Assert the mapping pipeline from raw record or payload to domain value, including defaults, null handling and the documented failure result (`T4`).
- Do not use `MockProxy` at this level when the real isolated dependency is available; the level exists to test the real adapter boundary (`T8`).

```typescript
const dir = mkdtempSync(join(tmpdir(), 'orders-'));
try {
  writeFileSync(join(dir, 'order.json'), rawOrderFixture);
  const adapter = new FileOrderAdapter(dir);
  const order = await adapter.findById('order-1');
  expect(order).toBeInstanceOf(Order);
  expect(order?.id).toBe('order-1');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
```

## End-to-end tests

### Scripts/CLI entry point

- Exercise the assembled CLI entry module (`src/index.ts` or `src/main.ts`, or the package's shipped entry artifact) with its real composition and adapters, not a mocked operation (`T5`).
- Run it against temporary input and output paths (`mkdtemp` plus cleanup) and assert observable results cumulatively: exit status, the complete expected `stdout` document, an empty `stderr` on a successful run without diagnostics, and the persisted file or relevant effect.
- Do not duplicate parser, pure-rule, operation or adapter cases here; cover the assembled workflow, its wiring and its documented failure behavior (`T8`).

```typescript
const dir = mkdtempSync(join(tmpdir(), 'cli-'));
try {
  const input = join(dir, 'report.md');
  writeFileSync(input, '# report\n');
  const result = spawnSync(process.execPath, [cliEntry, 'validate', input], { encoding: 'utf8' });
  expect(result.status).toBe(0);
  expect(result.stdout).toBe('validated\n');
  expect(result.stderr).toBe('');
  expect(existsSync(join(dir, 'report.validated.md'))).toBe(true);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
```

### Backend HTTP entry point

- Override `DatabaseModule` with `TestDatabaseModule`:

```typescript
.overrideModule(DatabaseModule).useModule(TestDatabaseModule)
```

- Register `DomainErrorFilter` as a global filter:

```typescript
app.useGlobalFilters(new DomainErrorFilter());
```

- Assert errors in the JSend fail shape:

```typescript
expect(response.body).toMatchObject({
  status: 'fail',
  data: { message: '...', code: OrderClosedError.CODE },
});
```

- Assert successful responses with `response.body.status === 'success'`.

### Frontend browser entry point

- Place tests in the correct phase file:
  - `smoke.spec.ts` — page load only, no data assertions.
  - `{module}.spec.ts` in the seeded-data phase — interactions with seeded database data.
  - `{module}.spec.ts` in the data-mutation phase — upload and delete operations.
- Browser specs live under `tests/e2e/`; the phase separation is carried by the reviewed Playwright configuration, and a project that separates the phases by folder may group them under `tests/e2e/smoke/`, `tests/e2e/seeded/` and `tests/e2e/mutation/` because the three phases are approved behavioural targets (`T10`).
- Every seeded-data and data-mutation spec includes a `pageerror` listener. The smoke phase is exempt because it only loads the page.

```typescript
let pageErrors: string[];
test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
});
test.afterEach(async () => {
  expect(pageErrors).toHaveLength(0);
});
```

## Test data and doubles

- Shared factories live under the test root, for example `tests/support/{feature}.factory.ts`, and never inside a production module (`T10`, `T15`).
- The factory uses `faker` for data generation or deterministic fixed values, or a mix of both; determinism is acceptable and randomness is not required. Do not use hardcoded inline domain objects or multi-field payloads in specs (`T15`).
- The factory imports entity types from the shared package when one exists, otherwise from the concept's own domain module (`<concept>.entity.ts`).
- The factory provides at least `create(overrides?)` and `createMany(count, overrides?)`.
- When the test needs an entity rather than a data-only record, the factory builds it through the entity factory/`create()`; never assign entity fields directly to construct test data.
- Use the same mocking library across backend and frontend: `vitest-mock-extended` (`T16`).
- `vi.mocked()` or a manual cast anywhere is a violation; use `MockProxy`.
- Use the same test runner on both sides: Vitest. Do not mix in Jest or another unit runner.
- If two different tools perform the same job, treat it as a violation and consolidate.
- Keep each spec independent of every other spec: `vi.clearAllMocks()` in `beforeEach` for parser and unit modules, `vi.clearAllMocks()` plus `vi.unstubAllGlobals()` in `afterEach` for service modules, `deleteAll()` in `beforeEach` where a repository module needs a clean slate, and a `pageErrors` array re-created in `test.beforeEach` for each browser spec. Order never matters: a spec run alone passes the same way it does in the full suite, because every module seeds its own factory data, the parser library and `fetch` are stubbed, and integration rows come from `createTestDatabase()` rather than a developer's database (`T18`).

## Execution and evidence

- The reviewed whole-suite command for the TypeScript workspace is the only execution path for the specs above; this guide names no command and installs nothing (`T19`).
- Discovery uses the reviewed Vitest and Playwright configuration, not the reference paths, which describe layout and imply no narrower directory run (`T13`).
- A test-architecture verdict is reported per spec file; a Vitest coverage report or a green Playwright phase is execution evidence reported beside that verdict and never the verdict itself (`T9`, `T21`).
- Every feature-spec happy case and rejection case traces to a spec at the level that owns its behavior (`T8`).
- Report the per-unit verified test distribution measured at the boundary each spec actually exercises: a verified ordering that fails `unit > integration > end to end` is reported `EXCEPTION REQUIRED`, naming the affected unit, its measured counts and the reason, never compliant (`T8`).
- Missing scoped evidence is judged per file on this stack. A `.spec.ts`, `.spec.tsx`, `.integration.spec.ts`, or `.e2e-spec.ts` file inside a module this guide covers, without the evidence its declared level requires, is `[FAIL]`. For uncovered concerns, use the agnostic review route rather than treating absence of this guide's coverage as an uncertainty verdict (`T14`, `T25`).

## Cross-stack parity

| Contract section            | Cited rule IDs                   | Language-specific achievement or N/A reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Applicability and ownership | `T1`, `T20`, `T24`, `T25`, `T26` | Scope is TypeScript/TSX backend, frontend and scripts/CLI code: the use-case, parser, repository, HTTP and scripts/CLI operation/adapter/entry-point boundaries plus the component/hook and service boundaries. Vitest, supertest, React, React Testing Library, Playwright, and Node.js process execution are reference choices; a destination rebinds its package manager, runner, and framework adapters in project-owned files. Status `reference`. A non-TypeScript file, a non-React UI, or an adapter with no selected guide is out of scope: `T24`–`T25` route it to the contract and the applicable implementation contract/shapes, so uncovered coverage alone never becomes an uncertainty verdict.                                                                                                                                                                     |
| Test pyramid mapping        | `T2`, `T3`, `T4`, `T5`, `T8`     | Three levels across backend, frontend and scripts/CLI: mocked-port use case or operation, mocked-external-library parser and directly-exercised pure rule (parser and pure rule only at L1 and L2), and mocked-service component units; real-isolated-database repository, stubbed-`fetch` service and isolated filesystem/client/repository adapter integration; `supertest` plus `TestDatabaseModule` HTTP, three-phase Playwright browser, and assembled CLI entry-point end to end. Verified per-unit counts follow `unit > integration > end to end`, and a failing ordering is reported `EXCEPTION REQUIRED` with the affected unit, counts and reason. Assertions are returned values, screen queries, mapped domain entities, JSend bodies, page-error counts, exit status, stream separation and persisted effects.                                                       |
| File organization           | `T2`, `T10`, `T11`, `T12`, `T13` | Every test lives under its test-owning unit's single `tests/` directory — the repository root for repository-wide tests, or the package root for an independently deployable application — in only the level directories it actually has tests for, drawn from `tests/unit/`, `tests/integration/` and `tests/e2e/`; no test file sits beside an implementation file and no `__tests__` directory lives inside a production module. Nested folders group tests by behavioural target and are chosen per project, with no role-named folder mandated. The `.spec.ts`, `.integration.spec.ts`, `.e2e-spec.ts`, and `.spec.tsx` suffixes carry level and discovery, with browser and CLI specs under `tests/e2e/`; parser and pure-rule specs apply only at L1 and L2. One behavior per file and per `describe` group; length never splits a cohesive file.                           |
| Unit tests                  | `T2`, `T3`, `T17`                | Direct construction and direct `execute()`, never through HTTP, a Nest application or a CLI entry point; `MockProxy<IRepository>` from `vitest-mock-extended` instead of `vi.fn()` or a manual mock; a backend or scripts/CLI parser unit only at L1 and L2 with the external parser library mocked at its boundary, asserting field mapping, type coercion, extraction and the documented failure result; a pure-rule unit only at L1/L2 with nothing doubled; components rendered with `renderWithQueryClient` and asserted through `screen.findByText`/`getByRole`; backend returned domain errors matched with `DomainError.isDomainError` and `toBeInstanceOf`, scripts/CLI returned errors matched by discriminated `code` or class type, never `toThrow()`; the service module doubled, the hook never; a CLI handler or entry is an Interface boundary, not a unit target. |
| Integration tests           | `T4`, `T6`, `T7`                 | `createTestDatabase()`/`migrateTestDatabase()` with a directly constructed repository and no `Test.createTestingModule()`; `vi.stubGlobal('fetch', …)` for the service level, whose real dependency is a remote HTTP service that cannot be isolated, so its transport is stubbed at that boundary (T4); a scripts/CLI filesystem, client or repository adapter against a real isolated dependency such as a temporary directory; a documented failure body maps to a returned typed domain error while a rejected transport stays a rejection, asserted with `.rejects.toBe(boundaryError)`.                                                                                                                                                                                                                                                                                      |
| End-to-end tests            | `T5`, `T7`, `T8`                 | `DatabaseModule` overridden by `TestDatabaseModule`, `DomainErrorFilter` registered globally, JSend `fail` and `success` bodies asserted. Declared difference: a Nest controller only binds transport to the use case, so its HTTP contract is asserted here and no `*.controller.spec.ts` exists. Browser specs split across smoke, seeded-data, and data-mutation phases, with a `pageerror` listener outside smoke. The assembled CLI entry point runs with real composition and adapters over temporary data, asserting exit status, `stdout`/`stderr` separation and the persisted effect without duplicating lower-level cases.                                                                                                                                                                                                                                              |
| Test data and doubles       | `T15`, `T16`, `T18`              | `tests/support/{feature}.factory.ts` shared factories, outside any production module, using `faker` or deterministic fixed values, or a mix of both, with `create()`/`createMany()` and entity construction through the entity factory; `vitest-mock-extended` is the single mocking facility, so `vi.mocked()` or a manual cast is a violation; Vitest is the single runner. Per-test isolation is `vi.clearAllMocks()` in `beforeEach`/`afterEach`, `vi.unstubAllGlobals()` in `afterEach`, `deleteAll()` where a repository module needs a clean slate, and a `pageErrors` array re-created in `test.beforeEach`.                                                                                                                                                                                                                                                               |
| Execution and evidence      | `T9`, `T14`, `T19`, `T21`, `T25` | The reviewed whole-suite command for the TypeScript workspace is the only execution path, and discovery follows the reviewed Vitest and Playwright configuration rather than the reference paths. A verdict is reported per spec file together with the per-unit verified test distribution and any `EXCEPTION REQUIRED` verdict naming the affected unit, its counts and the reason; a Vitest coverage report or a green Playwright phase is execution evidence beside it. `T14` is cited here rather than under File organization because the verdict scope belongs with the evidence rules: a covered module's spec file lacking its level's evidence is `[FAIL]`; an uncovered concern uses the contract's `T25` selection route, not an automatic uncertainty verdict.                                                                                                        |
| Cross-stack parity          | `T27`, `T28`, `T29`              | The ten sections keep the template order and rule granularity, every row here cites the identifiers it achieves, and the reference-path and reference-tool differences are declared rather than inherited generic-only. Parity evidence for this guide is the contract's `## Stack guides` row plus this table.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Open decisions              | `T22`, `T23`, `T30`–`T36`        | N/A — these govern stack-guide selection by a reviewer and the authoring of a new guide; none constrains this guide's body. `T24`–`T25` are not N/A: they are achieved above, in `Applicability and ownership` and in the `Execution and evidence` row. No open decisions remain: destination runner and framework bindings are project-owned, not unresolved here.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Open decisions

None. Destination-specific runner and framework bindings remain project-owned; they are not open decisions in this reference guide.
