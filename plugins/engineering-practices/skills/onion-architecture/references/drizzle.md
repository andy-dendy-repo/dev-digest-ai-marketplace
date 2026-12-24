# Drizzle and SQL drivers: the Infrastructure ring

Drizzle tables, query builders, `SQL` fragments, `$inferSelect` row types and the driver
client are persistence details. They live in the database folder and in each module's
repository. Nothing inward knows they exist. The core asks a **port** for domain data. The
same rules apply to Prisma, Kysely or TypeORM.

## Port in the core, implementation outside

```ts
// modules/orders/ports.ts: Application ring, domain types only
import type { OrderSummary } from '@acme/contracts';

export interface CustomerRef { id: string; paymentAccountId: string }
export interface OrdersPort {
  findCustomer(tenantId: string, customerId: string): Promise<CustomerRef | null>;
  listForCustomer(customerId: string): Promise<OrderSummary[]>;
}
```

```ts
// modules/orders/repository.ts: Infrastructure ring
import { and, eq } from 'drizzle-orm';
import * as t from '../../db/schema.js';
import type { Db } from '../../db/client.js';
import type { OrdersPort } from './ports.js';

export class DrizzleOrdersRepository implements OrdersPort {
  constructor(private db: Db) {}
  async findCustomer(tenantId: string, customerId: string) {
    const [row] = await this.db.select().from(t.customers)
      .where(and(eq(t.customers.tenantId, tenantId), eq(t.customers.id, customerId)));
    return row ? { id: row.id, paymentAccountId: row.paymentAccountId } : null;
  }
  async listForCustomer(customerId: string) {
    const rows = await this.db.select().from(t.orders).where(eq(t.orders.customerId, customerId));
    return rows.map(toOrderSummary);    // map row → domain here, never in the service
  }
}
```

Rules:
- **Port signatures use domain types** (shared contracts or the module's `domain.ts`). They
  never use `typeof t.x.$inferSelect`, row types, `SQL`, `Db`, or a transaction type.
- **Only repositories and the database folder import the schema.** A route or service that
  needs data adds a port method.
- **A module owns its tables' repository.** To read another module's data, depend on a port
  that module's repository implements, exposed through the container. Importing
  `../invoices/repository.ts` from `orders/` is what `no-foreign-repository` blocks.
- **Watch the type mapping.** Drizzle returns Postgres `numeric` as a JS `string` by default.
  Convert in the repository before the value crosses into a `z.number()` contract, and keep
  money in integer minor units or a decimal type rather than a float.
- **Migrations are infrastructure history.** Change the schema, generate a new migration
  with the project's script, and never edit one that has already been applied elsewhere.

## Transactions

Atomicity is a use-case decision: "issue the invoice *and* mark the order as billed, or
neither". So the use case opens the transaction, through a port, without seeing Drizzle.

```ts
// modules/invoices/ports.ts (Application): the use case names the repos it needs
export interface InvoicesUnitOfWork {
  run<T>(work: (repos: { invoices: InvoiceWritePort; orders: OrderBillingPort }) => Promise<T>): Promise<T>;
}

// db/client.ts (Infrastructure)
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOrTx = Db | Tx;

// db/unit-of-work.ts (Infrastructure): one generic class serves every module's port
export class DrizzleUnitOfWork<Repos> {
  constructor(private db: Db, private makeRepos: (tx: DbOrTx) => Repos) {}
  run<T>(work: (repos: Repos) => Promise<T>) {
    return this.db.transaction((tx) => work(this.makeRepos(tx)));
  }
}

// container.ts (composition root): getter typed as the port
get invoicesUow(): InvoicesUnitOfWork {
  return (this._invoicesUow ??= new DrizzleUnitOfWork(this.db, (tx) => ({
    invoices: new DrizzleInvoicesRepository(tx),
    orders: new DrizzleOrdersRepository(tx),
  })));
}
```

- Repositories take `DbOrTx` in their constructor so the same class serves both paths.
- A repository never opens its own transaction around another repository's writes. It may
  wrap its **own** multi-statement write (an invoice and its lines, delete + insert of a link
  set) in `this.db.transaction(...)`; inside a unit of work that becomes a savepoint.
- Keep slow I/O (HTTP calls, LLMs, parsing) outside `work`: the transaction holds a pooled
  connection and its row locks until it ends.
- The in-memory fake unit of work for tests just calls `work(fakes)`.
- Recent Drizzle versions wrap a failed query in `DrizzleQueryError`, whose message contains
  the SQL **and all parameters**. Translate it into the project's persistence error with a
  short message and the original on `cause`, so parameters don't leak into API responses or
  stored error text.

## Driver client

Create the client once, in the database folder. Only that folder imports the driver
(`postgres`, `pg`…). Raw SQL (`sql\`…\``) goes in a repository, like any other query.
