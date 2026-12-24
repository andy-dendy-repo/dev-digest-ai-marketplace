# Pure engine packages

Some products have a computation at their centre that deserves its own package: pricing,
scheduling, document analysis, a rules or review engine. It is a domain-service ring: data
in, decision out. It is often consumed from more than one place (API, worker, CLI, CI job),
so anything it imports becomes a dependency of all of them.

## Rules

- **No I/O.** No database, network, filesystem, child processes or `process.env`. Callers
  pass resolved values (rules, documents, configuration, the current time). (`engine-is-pure`)
- **Side effects only through an injected port.** If the engine must call something, such as
  an LLM, it declares or receives a port and never constructs the client.
- **An adapter shipped with the engine lives in one marked folder** (e.g. `src/llm/`), and
  only that folder may import the SDK. Exclude it explicitly in the layer check.
- **Inward imports only:** the schema library and the shared contracts. Never server modules,
  the database, adapters or the container.
- **New inputs are optional parameters.** A feature that needs more context adds an optional
  field; the caller resolves the data and passes it in. Existing consumers keep working.
- **Policy stays in the engine.** Invariants such as input sanitising, limits, or fencing of
  untrusted text before it reaches a prompt belong here, not in each caller.

## Changing the engine

- After changing an exported API, type-check the engine **and every consumer**. Consumers
  that compile against its source through a path alias break without a version bump.
- Engine tests stay hermetic: plain inputs, a stubbed port, no keys, no network.
