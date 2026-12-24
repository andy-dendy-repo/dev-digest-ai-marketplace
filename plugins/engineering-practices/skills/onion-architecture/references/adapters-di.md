# Ports, adapters and the composition root

## Where a port lives

| Port for… | Put it in | Examples |
|---|---|---|
| An external system several modules use | Next to the shared contracts, or a core `ports/` folder | `PaymentGateway`, `Mailer`, `ObjectStorage`, `LLMProvider`, `JobQueue`, `Clock` |
| A module's own persistence or a module-specific capability | The module's `ports.ts` | `OrdersPort`, `InvoiceTotalsPort`, `InvoicesUnitOfWork` |

A port declared inside the adapters folder points the wrong way: the core has to import the
adapter folder to see its own dependency. Declare the interface in the core and leave only
the class in the adapter.

A port's signature uses domain types only. SDK types (`Stripe.PaymentIntent`,
`S3Client`, `OpenAI.ChatCompletion`…) stop at the adapter.

If contracts are shared with a frontend, check whether the frontend reads the file you are
adding a port to. Ports are backend-only, so keep them out of what the client bundles.

## Writing an adapter

Each adapter lives in its own folder and:
- implements exactly one port;
- maps SDK responses into domain types;
- translates SDK and network errors into the project's own errors (e.g.
  `ExternalServiceError`, or `ConfigError` for missing keys), so the core never catches
  library-specific errors;
- has a mock (`MockPaymentGateway`, `MockMailer`…) that tests inject through the
  container's override mechanism.

Pure helpers with no I/O belong in the core, even when they started in the adapters folder.
Move such a helper next to its use case when you next touch it; the adapter may import it
from there, because that import points inward. Anything that wraps a native binary or a
library with side effects stays an adapter behind a port.

## The composition root

One file (or a small folder) knows the concrete classes:
- it constructs adapters lazily (`get storage()`, `async payments()`), so a missing key
  only fails the feature that needs it;
- it accepts overrides so tests inject mocks;
- it exposes shared repositories (`ordersRepo`, `invoicesRepo`…), so modules never import
  each other's repository files;
- it registers background job handlers through a `JobQueue` port, never from a route.

A getter returns the **port type**, not the class:

```ts
get ordersRepo(): OrdersPort {
  return (this._ordersRepo ??= new DrizzleOrdersRepository(this.db));
}
```

A getter typed as the concrete class lets every caller reach ORM-specific methods, and the
port stops being the boundary. When one repository serves two modules, type the getter as an
intersection of their ports (`InvoicesPort & InvoiceTotalsPort`).

Add an override slot when a route test needs to swap the implementation. Use-case tests
don't need one: they build the service with fakes directly.

A DI framework (NestJS, tsyringe, InversifyJS, awilix) can play the composition root. The
rule is the same: registration sees concrete classes, use cases see ports. Prefer constructor
injection to resolving from the container inside a use case.

## Services receive ports, not the container

```ts
export interface InvoicesServiceDeps {
  invoices: InvoicesPort;
  payments: () => Promise<PaymentGateway>;   // async factory when the adapter is built lazily
  events: EventBus;
}
export class InvoicesService {
  constructor(private deps: InvoicesServiceDeps) {}
}
```

A service that takes the whole container hides its dependencies, cannot be tested without
building a container, and can reach anything. New services take a deps object. When you
substantially edit an old one, convert it.

## Cross-cutting code

A folder named `platform/`, `common/` or `shared/` often mixes rings. Classify it file by
file, not as a folder:
- pure utilities (error classes, retry helpers, a logger interface) may be used by the core;
- the container and env config are the composition root;
- job queues, file readers and anything that touches the ORM are infrastructure.

A use case that needs a file read or a job queue gets it through a port.
