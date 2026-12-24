# Examples: common violation → target shape

The examples use a small shop backend with `orders/`, `invoices/` and `customers/` modules.
Rule names refer to [assets/depcruise.cjs](assets/depcruise.cjs). Map paths and names to
your project; the import direction is what matters.

## 1. Route queries the database (`routes-no-infra`)

**Before**

```ts
// orders/routes.ts
import { and, eq } from 'drizzle-orm';
import * as t from '../../db/schema.js';
import { totalsByOrder } from '../invoices/repository.js';   // also no-foreign-repository

app.get('/customers/:id/orders', { schema: { params: IdParams } }, async (req) => {
  const { tenantId } = await getContext(container, req);
  const [customer] = await container.db.select().from(t.customers)
    .where(and(eq(t.customers.tenantId, tenantId), eq(t.customers.id, req.params.id)));
  if (!customer) throw new NotFoundError('Customer not found');
  // …payment-status sync, more queries, rollups, invoice totals…
});
```

The route decides business rules, owns the payment sync, and knows the schema of several
tables. None of it can be tested without Postgres.

**After**

```ts
// orders/ports.ts (Application)
import type { OrderSummary, PaymentGateway } from '@acme/contracts';
export interface CustomerRef { id: string; paymentAccountId: string }
export interface OrdersPort {
  findCustomer(tenantId: string, customerId: string): Promise<CustomerRef | null>;
  listForCustomer(customerId: string): Promise<OrderSummary[]>;
}
export interface InvoiceTotalsPort { totalsByOrder(orderIds: string[]): Promise<Map<string, number>>; }
export interface OrdersServiceDeps {
  orders: OrdersPort;
  totals: InvoiceTotalsPort;
  payments: () => Promise<PaymentGateway>;
}

// orders/service.ts (Application)
export class OrdersService {
  constructor(private deps: OrdersServiceDeps) {}
  async listForCustomer(tenantId: string, customerId: string): Promise<OrderSummary[]> {
    const customer = await this.deps.orders.findCustomer(tenantId, customerId);
    if (!customer) throw new NotFoundError('Customer not found');
    // sync + rollup logic, all through ports
    return this.deps.orders.listForCustomer(customer.id);
  }
}

// orders/routes.ts (Presentation)
const orders = new OrdersService({
  orders: container.ordersRepo,
  totals: container.invoicesRepo,
  payments: () => container.payments(),
});
app.get('/customers/:id/orders', { schema: { params: IdParams } }, async (req) => {
  const { tenantId } = await getContext(container, req);
  return orders.listForCustomer(tenantId, req.params.id);
});
```

The totals query reaches `orders` as a port implemented by the invoices repository and
exposed through the container. `orders` no longer imports a file under `invoices/`.

## 2. Service takes the whole container (`core-no-composition-root`)

**Before**

```ts
// invoices/service.ts
import type { Container } from '../../container.js';
export class InvoicesService {
  constructor(private container: Container) {}
}
```

**After**

```ts
export interface InvoicesServiceDeps {
  invoices: InvoicesPort;                                 // from invoices/ports.ts
  mailer: () => Promise<Mailer>;                          // lazy, credentials resolved by the container
}
export class InvoicesService {
  constructor(private deps: InvoicesServiceDeps) {}
}
// routes.ts
const service = new InvoicesService({
  invoices: app.container.invoicesRepo,
  mailer: () => app.container.mailer(),
});
```

The constructor now lists every dependency, and a test passes two small fakes.

## 3. Port leaks ORM row types (`core-no-infra`)

**Before**

```ts
// invoices/service.ts
import type { InvoiceRow } from '../../db/rows.js';   // = typeof t.invoices.$inferSelect
```

**After**

```ts
// invoices/ports.ts
import type { Invoice } from '@acme/contracts';
export interface InvoicesPort { forOrder(orderId: string): Promise<Invoice[]>; }
// invoices/repository.ts maps InvoiceRow → Invoice inside the implementation
```

Renaming a column now changes one repository instead of every consumer of the row type.

## 4. Use case imports a pure helper from `adapters/` (`core-no-infra`)

**Before:** `orders/import.ts` → `../../adapters/csv/parse-order-lines.js`

`parseOrderLines` is a pure string → structure function with no I/O. It sits in `adapters/`
only by history.

**After:** move it to `orders/domain.ts` (or an `order-lines.ts` in the module) and import it
from there. A helper that **does** wrap I/O or a native binding (image processing, a CLI, an
SDK) stays in `adapters/`, and the use case receives it through a port.

## 5. Engine reaching outward (`engine-is-pure`)

**Wrong:** inside `packages/pricing-engine/src/quote.ts`

```ts
import { readFile } from 'node:fs/promises';
const rules = JSON.parse(await readFile(rulesPath, 'utf8'));
```

**Right:** the caller loads and parses the rules, then passes them in.

```ts
const quote = priceOrder({ lines, customerTier, rules: resolvedRules /* DiscountRule[] */ });
```
