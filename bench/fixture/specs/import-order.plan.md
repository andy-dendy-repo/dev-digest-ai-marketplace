# Import an order payload: implementation plan
Spec: specs/import-order.md · Spec status: approved · Plan status: approved

## Context
`src/domain/order.ts` defines `Order` and `OrderLine`. Nothing parses external payloads yet.

## Constraints
- `src/domain/` stays free of Zod and of imports from `src/import/` (AGENTS.md).

## Tasks
- [ ] T1 Parse a valid payload → AC-1 → "returns the domain order"
- [ ] T2 Report invalid payloads → AC-2 → "lists every problem with its path"
- [ ] T3 Verify (plan-verifier) → all ACs

### T1. Parse a valid payload [TDD] → AC-1
- Files: create src/import/import-order.ts, create test/import-order.test.ts
- Change: export `importOrder(payload: unknown): ImportResult`, where
  `type ImportResult = { ok: true; order: Order } | { ok: false; errors: { path: string; message: string }[] }`
- Skills: engineering-practices:zod
- Tests: test/import-order.test.ts › "returns the domain order"
- Done when:
  - a valid payload returns the trimmed domain order without unknown keys
  - `npm test` passes
  - `npm run typecheck` passes

### T2. Report invalid payloads [TDD] → AC-2
- Files: modify src/import/import-order.ts, modify test/import-order.test.ts
- Change: map every Zod issue to `{ path, message }`; never throw
- Skills: engineering-practices:zod
- Tests: test/import-order.test.ts › "lists every problem with its path"
- Done when:
  - a payload with several problems returns one entry per problem with dotted paths
  - a non-object payload (null, string) returns `ok: false`
  - `npm test` passes
  - `npm run typecheck` passes

## Traceability matrix
| AC | Priority | Tasks | Tests |
|---|---|---|---|
| AC-1 | P1 | T1 | returns the domain order |
| AC-2 | P1 | T2 | lists every problem with its path |

## Architecture review hotspots
- Zod imported only under `src/import/`.
