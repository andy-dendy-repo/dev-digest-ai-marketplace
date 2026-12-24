# Zod: parse at the edge, trust inside

Untrusted data enters at a few edges. **Parse it once there** into a domain type, and let the
type carry that trust inward ("parse, don't validate"). Parsing the same value again deep in
the core adds noise and suggests the boundary is in the wrong place.

## Where parsing happens

| Edge | Ring | Where |
|---|---|---|
| HTTP params, query, body | Presentation | The route schema |
| Env / config | Composition root | The config module, once at startup |
| Third-party API, SDK and CLI output, webhooks | Infrastructure (webhook bodies: Presentation) | The adapter maps payloads into domain types before returning |
| Database rows | Infrastructure | The repository maps rows into domain types (see [drizzle.md](drizzle.md)) |
| Queue messages | Presentation | The job handler, before it calls the use case |
| LLM structured output | Infrastructure | The LLM adapter |
| Files, user-supplied JSON | Infrastructure | The adapter that reads them |

## Contracts are the domain language

- Shared contracts (Zod schemas and their `z.infer` types used by API, engine and UI) form
  the innermost ring and import only `zod`.
- Find out how the project shares them: a workspace package, a path alias, code generation or
  a vendored copy. If there are copies, edit the source of truth and sync the rest.
- A shape that only one module needs belongs in that module's `domain.ts`. Keep the shared
  package for what crosses a process or package boundary.
- Derive types with `z.infer<typeof Schema>`. Do not hand-write a parallel interface that
  will drift.

## Inside the core

- Functions take already-parsed domain types. Do not call `.parse()` on a value that came
  from a port or from another use case.
- Business invariants that are not shape checks (e.g. "an invoice is overdue when it is
  unpaid `GRACE_DAYS` after its due date") are plain functions in the domain or the service,
  not Zod refinements spread across schemas.
- `safeParse` belongs at an edge that must degrade gracefully (e.g. tolerating a malformed
  third-party reply). In the core, a bad value is a bug, so let it throw.
