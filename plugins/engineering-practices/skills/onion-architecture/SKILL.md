---
name: onion-architecture
description: >
  Onion Architecture (ports and adapters, clean architecture) for TypeScript backends:
  which ring a file belongs to, which way imports may point, where ports, repositories,
  adapters, transactions and Zod parsing live, and a dependency-cruiser layer check that
  fails on new violations. Use whenever you add or change a route, service or use case,
  repository or Drizzle query, adapter or SDK client (payments, email, storage, LLM…),
  DB-backed feature, or pure engine/domain package; when a backend import crosses modules
  or reaches for the database, an SDK or the DI container; and when reviewing or
  refactoring backend layering. Use it even when the request never says "architecture":
  every backend feature lands in these rings.
metadata:
  sources: references.md
---

# Onion Architecture for TypeScript backends

**Dependency Rule: source-code imports point inward.** Inner rings define interfaces
(**ports**); outer rings implement them (**adapters**, **repositories**); one
**composition root** wires the two. The core runs without a database, network,
filesystem or third-party SDK.

Why it matters: the outside world is slow, sometimes billed, and swappable. If a use case
calls it through a port, a test swaps in a fake and stays hermetic, and replacing a
provider means writing one adapter.

## Map the project first

The rings are roles, not folder names. Before placing a file, find out which path plays
each role in this repository:

1. Read the project's `AGENTS.md` / `CLAUDE.md`, architecture docs and ADRs.
2. Read `tsconfig.json` `paths` and the workspace layout (monorepo packages, shared
   contract packages).
3. Open the closest existing feature and trace one request: route → use case → data
   access → wiring. Note the file names it uses for each role.
4. Look for an existing layer check (`.dependency-cruiser.*`, `eslint-plugin-boundaries`,
   `import/no-restricted-paths`).

**The project's documented conventions win over the defaults below.** Use the project's
own names (`usecases/`, `handlers/`, `infra/`…) and keep only the import direction. If the
project deliberately uses another architecture, follow it and say so instead of
introducing rings for one feature.

## Rings (centre → outside)

"Typical files" shows a feature-module layout; substitute what you mapped.

| Ring | Typical files | May import |
|---|---|---|
| **Domain** | shared contracts package, `modules/<m>/domain.ts` | A schema library such as `zod`, other domain files |
| **Engine** (optional) | a pure package, e.g. `packages/pricing-engine/src/**` | Domain; the outside world only through an injected port |
| **Application** | `modules/<m>/service.ts`, `ports.ts`, helpers, pipelines | Domain, Engine, its own `ports.ts`, pure utilities (errors, retry, logger interface), pure compute libraries and Node builtins (`path`, `url`, `crypto`) |
| **Infrastructure** | `db/**`, `adapters/**`, `modules/<m>/repository.ts`, job queue, file access | Anything inward, plus the ORM, drivers, SDKs and Node I/O (`fs`, `child_process`, `net`…) |
| **Presentation** | `modules/<m>/routes.ts`, controllers, CLI commands, job handlers | Application and Domain, plus the container to build services |
| **Composition root** | `container.ts`, `config.ts`, `app.ts`, `server.ts` | Everything; the only place that does `new ConcreteAdapter()` |

If a module has an `index.ts` barrel, it is that module's public surface for the
composition root. Other modules import the specific file they need (types, constants,
ports), never a foreign barrel: a barrel may re-export its repository.

The layer check identifies a ring by **path and file name**, so name a new file after its
role, the way its neighbours do.

## Workflow

1. **Classify.** Put every file you will touch into a ring. A pure function needed by the
   core (no I/O, no native binary) belongs in Domain or Application, even if similar code
   sits in an adapters folder today.
2. **Build inside-out.**
   1. Domain type or Zod contract.
   2. Port interface: in the module's `ports.ts`, or next to the shared contracts when
      several modules use the same external system.
   3. Use case that receives its ports as constructor arguments.
   4. Infrastructure implementation.
   5. Route.
   6. Wiring in the composition root, plus a fake or mock.
3. **Model on the target shape** in [examples.md](examples.md), not on the nearest legacy
   file. Leave unrelated violations alone, but add no new ones.
4. **Run the layer check** (below) and fix what it reports.
5. **Test by ring.** Use cases get in-memory fakes of their ports, repositories a real
   database, routes in-process HTTP injection. See
   [references/testing.md](references/testing.md).

**Done when** all of the following hold:
- The layer check exits 0, or, if the project has none, you checked every new import
  against the table.
- The project's type check passes for every package you changed and for its consumers,
  **including test files** (see [references/testing.md](references/testing.md#type-check-your-tests)).
- Every new port has a real implementation wired in the composition root and a fake or
  mock used by a test.

## Recipes

- **New endpoint.**
  1. Zod schema for params and body (route), and a response contract where the project
     keeps its contracts.
  2. A use-case method on the module's service.
  3. A port method, its repository implementation, and a container getter typed as the
     port.
  4. A thin route: `parse → service.method(...) → return`.
- **New external system** (API, CLI, SDK).
  1. A port that uses domain types only.
  2. An adapter that implements it and translates SDK errors into the project's own.
  3. Lazy construction in the composition root, with a way for tests to override it.
  4. A mock.

  See [references/adapters-di.md](references/adapters-di.md).
- **New input for a pure engine package.** Add an optional field to the engine's input;
  the caller resolves the value through a port and passes plain data in. See
  [references/pure-engine.md](references/pure-engine.md).
- **New table or query.** Change the schema and generate a new migration. The repository
  maps rows to domain types; the port signature never mentions the ORM. See
  [references/drizzle.md](references/drizzle.md).
- **Several writes that must be atomic.** The use case opens the unit of work, and
  repositories accept the transaction handle. See
  [references/drizzle.md](references/drizzle.md#transactions).

## Per-tool rules

Read the file for each tool you touch:

- Fastify routes, plugins, errors → [references/fastify.md](references/fastify.md)
- Drizzle, repositories, transactions → [references/drizzle.md](references/drizzle.md)
- Zod, where to parse, contracts → [references/zod.md](references/zod.md)
- Ports, adapters, container, mocks → [references/adapters-di.md](references/adapters-di.md)
- Pure engine packages → [references/pure-engine.md](references/pure-engine.md)
- Tests per ring → [references/testing.md](references/testing.md)
- Bad/good pairs → [examples.md](examples.md)
- Sources behind these rules → [references.md](references.md)

These rules say **where** code lives. For **how** to write it, use
`engineering-practices:fastify-best-practices`,
`engineering-practices:drizzle-orm-patterns`, `engineering-practices:zod` and
`engineering-practices:postgresql-table-design`.

## Layer check

If the project already has a layer check, run that one. Otherwise this skill ships a
dependency-cruiser **template**. Adding a dev dependency and a config file to a project is
the user's decision, so propose it unless the task asks for it.

1. Install dependencies and `dependency-cruiser` (dev) in the backend package.
2. Copy the template: `cp "${CLAUDE_SKILL_DIR}/assets/depcruise.cjs" .dependency-cruiser.cjs`
3. Edit every constant marked `ADAPT` to the paths you mapped.
4. Prove it sees your code: temporarily import the database client in a service and
   confirm the check fails. A pattern that matches nothing passes silently.

```bash
npx depcruise src --config .dependency-cruiser.cjs
```

| Rule | What it stops |
|---|---|
| `routes-no-infra` | Routes importing the database, adapters, repositories, SDKs or Node I/O |
| `core-no-infra` | Application code importing any of those, or the web framework |
| `core-no-composition-root` | Application code importing the container (service locator) or config |
| `no-foreign-repository` | One module importing another module's repository |
| `no-foreign-barrel` | One module importing another module's `index.ts` |
| `domain-is-pure` | Domain files importing anything but `zod` and domain files |
| `engine-is-pure` | A pure engine package importing Node I/O, SDKs or application code |
| `resolvable` | Unresolved imports, which would blind the package rules |
| `no-circular` (warn) | Import cycles between module files |

**Existing debt:** record it once with `--output-type baseline --output-to
.dependency-cruiser-known-violations.json`, then run the check with `--ignore-known`.
Regenerate the baseline only to remove entries. If new code violates a rule, fix the code.

The check sees imports only. Globals such as `fetch(...)`, `process.env` and
`setInterval` slip past it; review them by hand in the Domain, Engine and Application
rings.
