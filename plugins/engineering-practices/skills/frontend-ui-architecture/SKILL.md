---
name: frontend-ui-architecture
description: >
  Where code lives in a React or Next.js client and why: component placement and folder
  anatomy, when to split a component, where constants, helpers, lib modules, hooks and
  data/query code go, business-logic layering, import direction, path aliases, barrels, named
  exports and file naming. Use this skill whenever you create, move, split or review a
  component, page, route, hook, constant, helper or query in frontend code, whenever you ask
  yourself "where should this file/function go?", when promoting code to a shared folder, or
  when a review touches folder structure or imports, even if the user never says
  "architecture". Not for hook misuse or rendering performance
  (engineering-practices:react-best-practices), Next.js APIs (see the official Next.js docs)
  or test-writing (engineering-practices:react-testing-library).
metadata:
  sources: references/research-notes.md
---

# Frontend UI architecture

This skill settles **where code goes** in a React client and **why**, so that every new file
lands where the next reader expects it. The defaults fit Next.js App Router + TanStack Query;
the reasoning applies to any React app. Each rule carries its source tag `[Sn]`; the source
list and the trade-offs are in [references/research-notes.md](references/research-notes.md).

## Map the project first

The rules are about roles. Before placing a file, find out which folder plays each role here:

1. Read the project's `AGENTS.md` / `CLAUDE.md` and any frontend docs.
2. Read `tsconfig.json` `paths` for the aliases, and the lint config for enforced import rules.
3. Open the closest existing neighbour: a route with similar UI, a shared component, a data
   hook. Note folder names, file case, export style and where its tests sit.

**The project's documented conventions, and a pattern its code follows consistently, win over
the defaults below.** Consistency beats either choice [S7]. Use the defaults where the project
has no convention or contradicts itself.

| Role | Default location | Also seen as |
|---|---|---|
| **Route level**: entry files and route-private UI | `src/app/<route>/`, `_components/` | `src/pages/`, `src/routes/`, `src/features/<x>/` |
| **Shared app components**: know the domain, used by 2+ routes | `src/components/<kebab-name>/` | `src/widgets/`, `src/shared/components/` |
| **Design system**: domain-agnostic primitives | `src/components/ui/` | a vendored folder or package |
| **Cross-route non-UI code** | `src/lib/` | `src/shared/`, `src/core/` |

Apply the rules to the code you write or move. If existing code deviates, leave it unless the
task is about it: drive-by restructuring bloats diffs and hides the real change.

**Stay inside the client.** A UI task is not a licence to edit the backend or shared API
contracts. If the UI needs data the API doesn't return yet, make the prop optional, render
nothing when it's missing, and say which field is needed.

## Placement cheat sheet

| You are adding… | Put it in… |
|---|---|
| A new route | the framework's entry file (`page.tsx`): thin; it renders one view |
| UI used by one route only | that route's `_components/<Name>/` |
| A sub-part of one component | `<Parent>/_components/<Child>/`, or the parent file if tiny and inseparable |
| UI used by 2+ routes | the shared components folder |
| A domain-agnostic visual primitive (button, modal, chart) | the design system |
| A value used by one component | top of that module; `constants.ts` beside it once the file gets noisy |
| A value used across routes | the domain module in `lib/` that owns it (e.g. `ORDER_STATUSES` in `lib/order-status.ts`) |
| A user-visible string | the i18n messages if the project has them, never a constant or a template literal |
| A colour or spacing value | a design token or CSS variable, never a hex in a component |
| Pure logic for one component | `helpers.ts` beside it (+ `helpers.test.ts`) |
| Pure domain logic used across routes | `lib/<domain>.ts`, named after the domain, never `utils.ts` |
| UI state/wiring logic | a custom hook beside the component |
| A server request (query/mutation) | the domain's data-hook file, e.g. `lib/hooks/<domain>.ts`, built on the one API client |
| An API contract type | import it from the shared contracts or generated types; never redeclare it |
| A test | beside the file it tests: `Name.test.tsx`, `helpers.test.ts` |

## Import direction

**One-way:** design system ← `lib/` ← shared components ← routes. Each tier imports only from
tiers to its left [S14][S15][S26]:
- Shared components never import from a route.
- A route never imports another route's private components. Compose at the route level, or
  promote the shared piece instead.
- The design system imports nothing app-specific.

This keeps features deletable and stops cycles. It is the only way a shared component stays
shared rather than secretly depending on one screen.

## 1. Where components live

1. **Colocate by default.** New UI starts next to the route that uses it [S1][S7][S17]. Files
   that change together live together, so a feature can be read, changed and deleted in one
   place. In Next.js, only `page`/`route` files are routable, and a `_folder` opts out of
   routing entirely [S7].
2. **Promote on the second consumer, not before.** Move a component to the nearest common
   ancestor of its consumers: two siblings in one route share a parent `_components/`; two
   routes share the shared folder. A component with no domain knowledge goes to the design
   system [S15][S26]. Moving early guesses at reuse that rarely comes and turns `components/`
   into a junk drawer [S17][S18].
3. **Two tiers of shared UI.** App components know the domain (an order, an invoice, a price).
   Design-system pieces don't [S14][S15].
4. **Keep nesting shallow.** At most two levels of nested `_components/` below a route view
   [S1][S26]. Deeper usually means the parent does too much; split the view instead.
5. **Entry files stay thin.** `page.tsx` reads route params and renders one view component.
   The view, its state and its helpers live in `_components/<View>/` [S7].

## 2. Component folder anatomy

```
_components/OrdersPanel/
├── OrdersPanel.tsx          the component (named export)
├── index.ts                 one line: export { OrdersPanel } from "./OrdersPanel";
├── constants.ts             module constants (only if needed)
├── helpers.ts               pure functions (only if needed)
├── helpers.test.ts
├── OrdersPanel.test.tsx
├── StatusFilter.tsx         a small child tightly bound to the parent (allowed)
└── _components/<Child>/     a child big enough for its own folder
```

- **Create a file only when it has content.** An empty `constants.ts` is noise.
- **A per-component `index.ts` re-exports explicitly**, one component per folder. It gives the
  folder a stable import path [S15][S25]. If the project imports component files directly,
  skip it. Write no `export *` barrels, and no barrel that aggregates many modules: they
  inflate the module graph that dev server, tests and type-checker load, and they make import
  cycles easy [S37][S38][S39][S40]. A library entry point is where a barrel belongs [S39].
- **Named exports.** Use default exports only where the framework requires them (`page`,
  `layout`, `loading`, `error`, `React.lazy` targets…) [S7][S33].
- **A tightly bound child can share the parent's folder** as a sibling file, and a few tiny
  presentational atoms can share one file. One component per file is a default, not a law
  [S26][S32].

## 3. When and how to split a component

Split on **real signals**, not on line count. No authoritative source gives a numeric limit
[S2][S14][S20]. Split when one of these is true:
- The component has more than one concern: it fetches and also lays out and also handles a
  form [S2].
- A part is needed elsewhere (reuse).
- State or handlers for unrelated parts are tangled, or a part re-renders needlessly [S20].
- A part is hard to test on its own [S20].
- It contains nested `renderX()` functions; make them components [S14].

How to split:
- **Logic goes into a custom hook, not a "container" component.** The author of the
  container/presentational split withdrew it in 2019, because hooks do the job without an
  arbitrary division [S22][S3]. Name hooks after the use case (`useOrderEvents`), not the
  lifecycle (`useMount`) [S3].
- **Use composition before props.** If props keep growing, accept `children` or slot props, or
  build a compound component (`<Tabs>` + `<Tabs.Tab>` sharing context) [S5][S14][S21].
- **Some duplication is fine.** Two similar components are cheaper than the wrong shared
  abstraction. Extract when the shared shape is clear [S3][S18].
- **Server/client boundary (RSC).** Keep `'use client'` on the interactive leaf modules. It
  marks a module boundary: everything that module imports ships to the browser. Pass
  server-rendered UI into client components as `children` [S6][S8][S24].

## 4. Constants

1. **Start module-level**, outside the component body, so the value isn't recreated on every
   render. Move it to `constants.ts` beside the component when there are several or they are
   big maps [S17][S26].
2. **Cross-route constants belong to their domain module** in `lib/`, next to the functions
   that use them, not in a global `constants.ts` grab-bag [S26][S14].
3. **Use `as const` objects or literal unions, not `enum`**, with `satisfies` to check shape
   (`[...] as const satisfies readonly OrderStatus[]`). Enums are non-erasable TypeScript
   syntax and `--erasableSyntaxOnly` rejects them [S12][S33].
4. **Naming:** `CONSTANT_CASE` for module-level values meant never to change; `camelCase` for
   anything computed or local [S33].
5. **These are not constants:**
   - User-visible text, when the project has i18n. This includes words and unit letters inside
     formatted values: the helper returns parts (`{ m: 1, s: 42 }`) and the message holds the
     pattern (`"{m}m {s}s"`). Hard-coding `` `${m}m ${s}s` `` bypasses translation.
   - Colours and spacing, which are tokens.
   - Environment config, read in one place. In Next.js only `NEXT_PUBLIC_*` reaches the
     browser [S9][S14].
6. **Query keys are not loose constants.** They live in the domain's key factory (§6) [S28].

## 5. helpers vs lib vs hooks

Sources disagree on what `lib/` and `utils/` mean [S14][S16][S26][S36]. If the project defines
them, use its definitions. Otherwise:

| Name | Means | Example |
|---|---|---|
| `helpers.ts` (in a component folder) | pure functions for that component/route only | `OrdersPanel/helpers.ts` → `visibleOrders` |
| `lib/<domain>.ts` | cross-route non-UI code: domain logic, formatters, providers | `format-price.ts`, `order-status.ts` |
| the API client module | the single configured HTTP client | `lib/api.ts` → `api.get`, `ApiError` |
| `lib/hooks/<domain>.ts` | query hooks and definitions, one file per API domain | `hooks/orders.ts` |
| `useX.ts` beside a component | UI hooks (state, effects, shortcuts) for that component | `useTableShortcuts.ts` |

- **Don't start a `utils` bucket.** It collects dead code because nobody notices when the last
  caller is deleted [S17]. Name modules after the domain they serve.
- **Promotion is the same as for components:** `helpers.ts` → `lib/<domain>.ts` when a second
  route needs it. Promote the tests along with the code [S14][S26].
- **The `use` prefix is only for functions that call hooks** (`getSorted`, not `useSorted`) [S3].
- **Pure first.** Put logic that doesn't need React in a plain function, so it can be tested
  without rendering [S30].

## 6. Business logic and data

Use four layers, kept as light as the feature allows [S30][S3][S18]:

```
component (render + wire events)
  → hook (UI state, derived values, handlers)
    → domain module (pure TS: rules, sorting, counting, formatting)
      → data hook (per API domain) → API client → backend
```

1. **Components stay thin.** A rule such as "count before filtering" lives in a named, tested
   pure function that the component calls [S30].
2. **Event-caused logic goes in event handlers.** Compute derived values during render. Don't
   mirror props or query data into `useState` + `useEffect` [S4][S27].
3. **Server state lives in the query cache.** Client state is what's left, and it is usually
   small: keep it local and lift it only to the closest common parent. Use context only when
   prop drilling really hurts [S11][S19][S23].
4. **Query code lives with its domain.** With TanStack Query v5, key every query through the
   domain's key factory and build it from `queryOptions` in the same file [S11][S28][S29]:

   ```ts
   // lib/hooks/orders.ts
   export const orderKeys = {
     all: ["orders"] as const,
     byCustomer: (customerId: string) => [...orderKeys.all, customerId] as const,
   };
   export const customerOrdersOptions = (customerId: string) =>
     queryOptions({
       queryKey: orderKeys.byCustomer(customerId),
       queryFn: () => api.get<Order[]>(`/customers/${customerId}/orders`),
     });
   export function useCustomerOrders(customerId: string | null | undefined) {
     return useQuery({ ...customerOrdersOptions(customerId ?? ""), enabled: !!customerId });
   }
   ```

   Mutations invalidate through the factory, never through a retyped array. Keys stay with
   their domain, not in a global `queryKeys.ts` [S28].
5. **Keep the project's one data approach.** Next.js asks for a single approach per app: an
   external HTTP API, a server-only Data Access Layer, or component-level access [S9]. Find
   out which one is used and don't add a second ad hoc. Start a server-only module with
   `import "server-only"` so a client import fails the build [S8][S9].

## 7. Imports, aliases, naming

- **Aliases.** Use the project's alias (commonly `@/…`) for anything outside the current
  component folder, and relative paths only inside one component tree (`./constants`,
  `../helpers`). `../../../../lib` chains break when files move and hide the tier being
  imported [S10][S14][S25].
- **Don't import through the back door.** Import a design-system package from its public entry,
  and a component through its folder when the folder has an `index.ts`.
- **File naming.** Sources split between kebab-case and PascalCase [S14][S26][S32], so keep
  what the project has. With no convention: PascalCase for a component file and its private
  folder, kebab-case for shared folders and non-component modules, `useX.ts` for hooks.
- **Colocate tests, styles and stories** with the module they cover [S17][S13]. Browser e2e
  tests sit at the project root or in their own package.

The mechanical rules (import direction, deep relative imports, `export *`) belong in lint. See
[references/lint-rules.md](references/lint-rules.md) when the project wants them enforced.

## Before you finish: checklist

- [ ] The project's own conventions were checked first, and the new files match their neighbours.
- [ ] Nothing was promoted to a shared folder without a second consumer.
- [ ] No import goes against the direction above, and no route imports another route's private UI.
- [ ] No new `export *`, `utils.ts`, `enum` or global constants file.
- [ ] Components are thin: rules live in named pure functions, server data in the query cache, and nothing is mirrored into state.
- [ ] Strings, colours and contract types come from the project's messages, tokens and contracts.
- [ ] Nothing outside the client changed.
- [ ] Tests sit beside the code, and moved helpers took their tests with them.
- [ ] The project's lint, type check and tests pass.
