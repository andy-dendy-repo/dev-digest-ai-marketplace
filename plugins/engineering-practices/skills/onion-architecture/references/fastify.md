# Fastify: the Presentation ring

Fastify is a delivery mechanism. A route translates HTTP into a use-case call and the result
back into HTTP, and that is all it does. Business decisions and data access stay out of it,
so the same use case can be driven by a route, a job, a CLI, or a test. The same applies to
Express, Hono or a NestJS controller.

## A thin route

```ts
export default async function ordersRoutes(appBase: FastifyInstance) {
  const app = appBase.withTypeProvider<ZodTypeProvider>();
  const orders = new OrdersService({               // build from ports, not from the container
    orders: app.container.ordersRepo,              // implements OrdersPort
    totals: app.container.invoicesRepo,            // implements InvoiceTotalsPort
    payments: () => app.container.payments(),
  });

  app.get('/customers/:id/orders', { schema: { params: IdParams } }, async (req): Promise<OrderSummary[]> => {
    const { tenantId } = await getContext(app.container, req);
    return orders.listForCustomer(tenantId, req.params.id);   // parse → call → return
  });
}
```

A route may:
- validate and parse params, query and body with a schema (JSON Schema, or Zod through
  `fastify-type-provider-zod`);
- declare its 2xx body as `schema.response` from the shared contract. The Zod serializer
  **parses** the body: unknown keys are dropped, `.default()`s are filled in, and a mismatch
  becomes a 500. Be careful with contracts that have defaults and with stored documents that
  may predate their contract;
- resolve the request context (user, tenant);
- call one use case;
- set headers, status codes for success variants, and streaming framing.

Everything else (queries, loops over rows, calls to external systems, deciding what a status
means) belongs in the service. Tenant or owner checks on an `:id` are a use-case rule too, so
that jobs and CLIs get them as well.

## Wiring services

- Decorate the app with the container once, where the app is built. A route plugin reads it
  **only to build services**, passing each one the specific ports it needs. The route is the
  edge of the onion, so it may see the container. Services never do
  (`core-no-composition-root`).
- One service instance per plugin registration is fine. Services are stateless over their
  ports.
- Module plugins are encapsulated: each module's routes are their own plugin. Share app-wide
  things (container, auth context) through decorators set at the root, and keep feature state
  inside the feature plugin. Wrap with `fastify-plugin` only when a decorator must escape to
  the parent context, on purpose.

## Errors

- Use cases throw named application errors (`NotFoundError`, `ValidationError`,
  `ExternalServiceError`…) with a stable `code`.
- One `setErrorHandler` turns them into the error envelope and HTTP status. Services never
  touch `reply` and never pick a status code.
- A new error kind gets a new error class. Mapping it to a status is a presentation concern
  that stays in the error handler.

## Streaming and long runs

An event bus is infrastructure. A use case publishes events through an injected `EventBus`
interface. The route only subscribes and streams (SSE, WebSocket).
