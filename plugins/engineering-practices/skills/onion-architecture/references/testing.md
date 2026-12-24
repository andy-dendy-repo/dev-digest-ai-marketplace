# Testing by ring

Onion's payoff is that the core is testable without infrastructure. Each ring has a natural
test style, and a test that needs Docker to check business logic means that logic sits in the
wrong ring.

| Ring | Test style | Fakes |
|---|---|---|
| Domain, Engine | Plain unit tests on pure functions | None needed |
| Application (use cases) | Construct the service with in-memory fakes of its ports | Small object literals implementing the port, or the shared mocks |
| Infrastructure: repositories | A real database, e.g. Testcontainers | None: this is the real thing |
| Infrastructure: adapters | Unit tests against recorded or stubbed SDK responses; never live keys | Stub the SDK, not the port |
| Presentation | In-process HTTP (`app.inject()` in Fastify) on an app built with container overrides | `MockPaymentGateway`, `MockMailer`… |

Keep database tests apart from the hermetic ones, by file suffix or folder, so the fast lane
runs without Docker. Use the project's existing convention.

## A use-case test

```ts
const orders: OrdersPort = {
  findCustomer: async () => ({ id: 'cus_1', paymentAccountId: 'acct_1' }),
  listForCustomer: async () => [orderSummary({ number: 1 })],
};
const totals: InvoiceTotalsPort = { totalsByOrder: async () => new Map() };
const service = new OrdersService({ orders, totals, payments: async () => new MockPaymentGateway() });

expect(await service.listForCustomer('tenant', 'cus_1')).toHaveLength(1);
```

No container, no Docker, no network. If a use case is hard to construct like this, its
dependencies are too wide. Narrow the deps object instead of reaching for the container.

## Type-check your tests

Vitest and other transpile-only runners strip types without checking them, so a fake that no
longer matches its port still runs green. Check whether the project's type check covers test
files (`include` / `exclude` in `tsconfig.json`). If it doesn't, run the compiler with a
config that includes them:

```bash
npx tsc --noEmit -p tsconfig.test.json   # or the project's equivalent
```
