# Research notes: React/Next.js UI architecture

The research behind the `frontend-ui-architecture` skill: takeaways per question, where the
sources disagree, what no source settles, and the source list. `[Sn]` tags in
[SKILL.md](../SKILL.md) use the numbering at the end of this file.

## Key takeaways by question

### 1. Where do components live?

1. **Colocate by default.** Put code as close as possible to where it is used, and keep files that change together next to each other [S1][S17][S14]. Promote a component to a shared folder only when a second consumer appears [S26][S15].
2. **Organize the top level by feature/domain rather than by file type** once the app is more than trivial. Keep technical folders (`components/`, `hooks/`, `utils/`) for code that really is shared [S14][S26][S25][S1]. The folder tree should "scream" the domain, not the framework [S31].
3. **Keep two tiers of components.**
   - A shared, domain-agnostic UI kit (`components/ui`, or a vendored package). It must never import from features.
   - Feature or route components. These hold the domain knowledge.

   [S14][S15][S26]
4. **Next.js App Router:** files inside `app/` are not routable unless they are `page`/`route`, so colocating components and helpers inside route segments is safe. `_private` folders opt a folder out of routing and separate UI logic from routing. `(groups)` organize routes without changing URLs. Next.js is officially unopinionated: it lists three strategies and asks you to pick one and stay consistent [S7]:
   - everything outside `app/`
   - top-level folders inside `app/`
   - split by feature/route
5. **Keep nesting shallow.** The React FAQ says at most 3–4 nested folders [S1]. Wieruch says no more than two levels per component folder [S26].
6. **Start small and let structure emerge.** Feature-Sliced Design v2.1 ("pages first") keeps UI and logic in the page slice until several pages reuse it, and only then moves it down a layer [S15]. Robin Wieruch's progression goes single file → files → folders → technical folders → feature folders [S26]. The React FAQ says "don't overthink it" [S1].

**Disagreements / trade-offs:**
- **Folder per component vs flat files.** Josh Comeau gives every component a folder with an `index.ts` redirect [S25], and Airbnb uses `index.jsx` as a directory's root component [S32]. bulletproof-react [S14] and the barrel critics [S38][S39][S40] prefer direct file imports.
- **How many layers.** FSD has 6 layers plus slices and segments [S15]. bulletproof-react has 3 tiers: shared → features → app [S14].
- **Where project files sit.** Next.js allows colocating them inside `app/` or keeping `app/` routing-only [S7]. FSD recommends keeping Next's `app/` thin and re-exporting pages from `src/` [S15].

### 2. How should components be split?

1. **One concern per component.** "A component should ideally only be concerned with one thing. If it ends up growing, it should be decomposed." The component tree often mirrors the data model [S2].
2. **Split when you feel real pain, not ahead of time.** Signals: re-render cost, reuse, tangled state/handlers, testability [S20]. Avoid hasty abstractions, because "duplication is far cheaper than the wrong abstraction" [S18][S20]. React's own docs: "some duplication is fine" [S3].
3. **Turn nested `renderX()` helpers into real components** [S14].
4. **Use composition instead of piling on props.**
   - Too many props is a smell: split the component, or accept `children`/slots [S14][S5].
   - Prefer inversion of control: "make your abstraction do less stuff, and make your users do that instead" [S21].
   - Use compound components (`<Tabs>`/`<Tabs.Tab>` with shared context) when parts must cooperate [S21].
5. **Container/presentational is no longer the default split.** Abramov (2019): "I don't suggest splitting your components like this anymore… Hooks let me do the same thing without an arbitrary division" [S22]. Move stateful logic into a custom hook instead [S3], or into a "headless" hook that the UI consumes [S30].
6. **RSC boundary.** Keep `'use client'` on the interactive leaves. It marks a *module* boundary, and everything that module imports goes into the client bundle. Pass server-rendered UI into client components as `children`/props [S6][S8]. Mental model: `UI = f(data, state)`, split across server and client [S24].
7. **Barrel (`index.ts`) files.** Avoid them in application code:
   - They inflate the module graph that dev servers, test runners, linters and TypeScript must load [S38][S40][S37].
   - They make circular imports easy [S39][S15].
   - They do not actually stop deep imports [S39][S15].

   If you keep public-API index files, re-export explicitly (no `export *`) and give each `shared/ui` component its own index [S15]. Barrels are fine as a *library* entry point [S39].
8. **One component per file is a convention, not a law.** Airbnb allows only one per file (several stateless ones are tolerated) [S32]. Wieruch keeps tightly coupled children in the parent's file [S26].

**Disagreements / trade-offs:**
- **Barrels.** Josh Comeau (updated 2025) calls barrel avoidance premature for apps of his size (~15% of 1,200 files) and more important for npm libraries [S25]. Atlassian measured large gains at Jira scale [S40]. Atlassian also admits trade-offs: barrels gave control over public APIs, and direct imports may increase coupling [S40].
- **Barrel optimization in Next.js.** `optimizePackageImports` fixes barrels only for listed packages. It is still marked experimental. It only works on files that contain nothing but re-exports [S37][S39].
- **No authoritative numeric size or prop limits exist.** Sources give qualitative triggers only [S2][S20][S14].

### 3. Where do constants go?

1. **Module-level first.** Define a constant at the top of the module that uses it, outside the component body. Move it to a shared constants file only when more than one module needs it. This is colocation applied to constants [S17][S26].
2. **Per-feature `constants.ts`** sits inside the feature or component folder [S26]. **A single app-wide `constants.ts`** holds truly global values such as design-ish tokens, breakpoints and public keys [S25].
3. **Separate config from constants.** Environment-derived configuration belongs in a dedicated config module; bulletproof-react's `config/` holds "global configuration and exported environment variables" [S14]. In Next.js:
   - Only `NEXT_PUBLIC_*` variables reach the client.
   - Secrets must be read only in server-only code.
   - Next recommends that *only* the Data Access Layer touch `process.env` [S9].
4. **Prefer `as const` objects or string-literal unions to `enum`.**
   - The TS Handbook says you "may not need an enum when an object with `as const` could suffice", which keeps code aligned with JavaScript [S12].
   - TS 5.8's `--erasableSyntaxOnly` rejects `enum` (and namespaces, parameter properties) for type-stripping runtimes [S12].
   - Google forbids `const enum` [S33].
5. **Naming.**
   - Google: `CONSTANT_CASE` marks module-level values intended never to change. Function-local values use `lowerCamelCase` [S33].
   - Airbnb: uppercase only if the value is exported, `const`, and deeply immutable [S32].
6. **Query keys count as constants too.** Colocate them per feature with a key factory, "not globally in `/src/utils/queryKeys.ts`" [S28].

**Disagreements / trade-offs:**
- **Where to start.** Comeau centralizes app-wide values in one `src/constants.ts` [S25]. Wieruch and bulletproof-react start from colocated, per-module files [S26][S14].
- **Plain `enum`.** Google still allows plain `enum` [S33]. The TS team's newer tooling flag pushes away from it [S12].

### 4. utils/helpers vs lib/ vs services/

1. **`utils/`** holds generic, pure, project-agnostic functions ("a utility is a generic function that accomplishes an abstract task"). **`helpers/`** holds project-specific functions [S25][S26]. Wieruch says the names themselves are up to you [S26].
2. **`lib/`** holds pre-configured wrappers around third-party libraries: an API client instance, an SDK init, a configured query client [S14][S26]. bulletproof-react keeps a single pre-configured API client in `lib/` [S14].
3. **Avoid the `utils` dumping ground.** Shared utils folders collect dead code because nobody notices when the last consumer is deleted. Keep helpers next to their consumer until they are reused [S17]. Feature-specific helpers live in `features/<x>/utils` [S14].
4. **Keep request declarations out of `lib/`.** Each request (types/schema, fetcher, query hook or options) is declared in the feature's `api/` folder [S14]. Wieruch adds a top-level `api/` only when many features share endpoints [S26].
5. **Hook vs plain function.** Use the `use` prefix only if the function calls hooks; otherwise write a plain function (`getSorted`, not `useSorted`) [S3]. Component-specific hooks sit next to the component. Generic ones go in `hooks/` [S25][S26].
6. **"services/" is not a term the current primary sources use.** It shows up in older guides (see Rejected). In Next.js the server-side counterpart is the Data Access Layer (`data/` in the docs' examples) [S9]. In FSD it is the `api`/`model` segments [S15].

**Disagreements / trade-offs:** what `lib/` means differs by source:
- **Wrappers around third-party libraries** [S14][S26].
- **"Library functions like format-date"** plus `lib/utils` (the `cn` helper); this is shadcn/ui's convention [S36].
- **All non-UI code, with domain logic in `lib/core`** [S16].
- **Just a placeholder name with no framework meaning** (Next.js docs) [S7].

Pick one meaning per project and write it down.

### 5. Where does business logic live?

1. **Keep components thin.** Components render and wire events. Stateful UI logic goes in custom hooks named for a concrete use case (`useChatRoom`, not `useMount`) [S3]. Domain rules go in plain TS modules that can be tested without React. Network/gateway code goes in its own layer, so changes to the API shape touch one file [S30].
2. **Event-caused logic goes in event handlers.** Derived values are computed during render, not synced with Effects [S4].
3. **Server state is not client state.**
   - Use TanStack Query as the server cache [S11][S19][S27].
   - Don't copy query data into `useState` [S27].
   - Once server data moves to TanStack Query, the global client state left over is "usually very tiny" [S11].
4. **Colocate query definitions per feature** (`features/x/queries.ts`) [S27][S28]. In v5, prefer `queryOptions(...)` as the main shared abstraction. It can be reused by `useQuery`, `useSuspenseQuery`, prefetching and `getQueryData` [S11][S29]. Wrap it in a custom hook only when the hook adds logic [S29].
5. **Keep state as local as possible.** Lift it to the closest common parent, and reach for context only when prop drilling really hurts [S19][S17][S23].
6. **Next.js App Router data access.**
   - Fetch in Server Components.
   - Pick *one* approach (external HTTP API, Data Access Layer, or component-level), not a mix.
   - For new projects, Next recommends a DAL: a `server-only` module that does authorization and returns minimal DTOs.
   - Server Actions stay thin, delegate to the DAL, and re-check auth inside each action, because each one is a public POST endpoint.

   [S9][S8]
7. **Guard environments.** Use `import 'server-only'` (or `client-only`) so a wrong-side import fails the build [S8][S9].

**Disagreements / trade-offs:**
- **Custom hook per query vs `queryOptions`.** TkDodo (2020/2023) and bulletproof-react recommend a custom hook per query/request [S27][S14]. TkDodo's 2024 post says custom hooks "won't be my first choice" now that `queryOptions` exists [S29].
- **How much layering.** Fowler/Qiu argue for full layering (view / hook view-model / domain classes / gateway) [S30]. React docs and Kent C. Dodds stress keeping abstraction light [S3][S18]. Scale the layering to the app.
- **The DAL does not fit every app.** The DAL guidance assumes the Next server talks to the DB. A client that calls a separate backend is Next's "External HTTP APIs" approach [S9].

### 6. Naming, import boundaries, aliases, colocated tests/styles/stories

1. **Pick one filename case and enforce it with a linter.**
   - kebab-case is the most common modern choice: bulletproof-react (via `eslint-plugin-check-file`) [S14], Wieruch [S26], Next.js doc examples [S8].
   - TkDodo recommends `unicorn/filename-case` to stop bikeshedding [S39].
   - Hook files are `use-*.ts` with `use*` exports [S3][S25].
2. **Imports flow one way: shared → features → app.** Features never import each other; compose features at the app/route level. Enforce this with `import/no-restricted-paths` zones [S14][S35] or with `eslint-plugin-boundaries` [S34].
   - In boundaries v7.x the main rule is `dependencies`.
   - `element-types` is now an alias of `dependencies`.
   - `entry-point`, `no-private` and `external` are deprecated [S34].
3. **FSD layer rule:** a module imports only from layers strictly below it, and slices on the same layer cannot import each other. Steiger is FSD's linter for this; it is in beta [S15].
4. **Path aliases:** `@/*` → `src/*` is Next's `create-next-app` default and bulletproof-react's standard. Aliases keep imports stable when files move [S10][S14][S25].
5. **Colocate tests next to the module.** Integration tests sit in the feature folder; e2e tests sit at the repo root [S17]. Stories go next to the component [S13]. Styles go next to the component [S17].
6. **Exports.**
   - Google bans default exports: there is no canonical name, and named imports fail loudly [S33].
   - Airbnb prefers a default export for single-export modules [S32].
   - Next.js special files (`page`, `layout`, …) default-export by convention [S7][S8].

   A common compromise is named exports everywhere except framework entry files.
7. **Mark the server/client boundary in the file system.** Use `server-only` for server modules [S8]. `'use client'` belongs on the first line of interactive leaf modules [S6].

**Disagreements / trade-offs:**
- **Filename case.** Airbnb uses PascalCase component files (guide last changed 2021) [S32]. Google uses `snake_case` [S33]. Modern React/Next sources use kebab-case [S14][S26][S8].
- **Aliases vs relative imports.** Google prefers relative imports within a project and warns against long `../../../` chains [S33]. Next.js and bulletproof-react prefer `@/` aliases [S10][S14]. "Relative inside a feature, alias across features" is a synthesis, not a sourced rule.
- **What boundaries cost.** Boundary tooling adds config overhead. Abramov warns against lint rules that police style rather than bugs [S23].

---

## Not settled by any source

1. **Numeric thresholds.** No authoritative source gives a maximum line or prop count, only
   qualitative triggers [S2][S14][S20]. Treat any number as a local heuristic.
2. **Relative vs alias imports inside a feature.** Google prefers relative imports [S33];
   Next.js and bulletproof-react default to `@/` [S10][S14]. "Relative within a component tree,
   alias outside it" is a synthesis.
3. **Custom hook vs `queryOptions` as the per-domain export.** TkDodo has shifted toward
   `queryOptions` [S29]; bulletproof-react still shows hooks [S14]. The skill uses both: options
   as the definition, a thin hook where it adds logic.
4. **FSD vs three tiers** for a mid-size app. Both are credible, and FSD v2.1's "pages first"
   narrows the gap. FSD needs `_app`/`_pages` renaming to coexist with Next.js [S15].

---

## Sources

The URLs were fetched and checked against the claims they support on 2026-11-26 (one
exception: [S22]). Check fast-moving pages again before relying on a detail.

Trust levels:
- **primary:** owner of the technology
- **high:** recognized expert or widely adopted reference
- **medium:** credible but opinionated, dated or narrow

### Official documentation

| # | Source | Owner | Date | Trust |
|---|---|---|---|---|
| S1 | [File Structure (React FAQ, legacy)](https://legacy.reactjs.org/docs/faq-structure.html) | React team | undated, frozen 2023 | primary |
| S2 | [Thinking in React](https://react.dev/learn/thinking-in-react) | react.dev | current | primary |
| S3 | [Reusing Logic with Custom Hooks](https://react.dev/learn/reusing-logic-with-custom-hooks) | react.dev | current | primary |
| S4 | [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) | react.dev | current | primary |
| S5 | [Passing Props to a Component](https://react.dev/learn/passing-props-to-a-component) | react.dev | current | primary |
| S6 | [`'use client'` reference](https://react.dev/reference/rsc/use-client) | react.dev | current | primary |
| S7 | [Project structure and organization](https://nextjs.org/docs/app/getting-started/project-structure) | Next.js | 2026-07-21 | primary |
| S8 | [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components) | Next.js | 2026-10-05 | primary |
| S9 | [How to think about data security in Next.js](https://nextjs.org/docs/app/guides/data-security) | Next.js | 2026-11-18 | primary |
| S10 | [Absolute imports and module path aliases](https://nextjs.org/docs/app/getting-started/installation#set-up-absolute-imports-and-module-path-aliases) | Next.js | 2026-10-02 | primary |
| S11 | [Does this replace client state?](https://tanstack.com/query/latest/docs/framework/react/guides/does-this-replace-client-state) · [Query Options](https://tanstack.com/query/latest/docs/framework/react/guides/query-options) | TanStack | v5 docs | primary |
| S12 | [Enums: objects vs enums](https://www.typescriptlang.org/docs/handbook/enums.html) · [TS 5.8 `--erasableSyntaxOnly`](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html) | Microsoft | 2025 | primary |
| S13 | [How to write stories](https://storybook.js.org/docs/writing-stories) | Storybook | current | primary |

### Reference architectures

| # | Source | Owner | Date | Trust |
|---|---|---|---|---|
| S14 | bulletproof-react: [Project Structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) · [Project Standards](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-standards.md) · [Components and Styling](https://github.com/alan2207/bulletproof-react/blob/master/docs/components-and-styling.md) · [API Layer](https://github.com/alan2207/bulletproof-react/blob/master/docs/api-layer.md) · [State Management](https://github.com/alan2207/bulletproof-react/blob/master/docs/state-management.md) | Alan Alickovic | 2024–2026 | high |
| S15 | Feature-Sliced Design v2.1: [Overview](https://feature-sliced.design/docs/get-started/overview) · [Public API](https://feature-sliced.design/docs/reference/public-api) · [Usage with Next.js](https://feature-sliced.design/docs/guides/tech/with-nextjs) · [Migration v2.0→v2.1 ("pages first")](https://fsd.how/docs/guides/migration/from-v2-0/) · [Steiger linter](https://github.com/feature-sliced/steiger) | FSD core team | 2018–2025 | high |
| S16 | [Guide to React project structure](https://testdouble.com/insights/react-project-structure-guide) | Tommy Groshong, Test Double | 2021-11-29 | medium |

### Expert articles

| # | Source | Author | Date | Trust |
|---|---|---|---|---|
| S17 | [Colocation](https://kentcdodds.com/blog/colocation) · [State Colocation will make your React app faster](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster) | Kent C. Dodds | 2019 | high |
| S18 | [AHA Programming](https://kentcdodds.com/blog/aha-programming) | Kent C. Dodds | 2020-06-22 | high |
| S19 | [Application State Management with React](https://kentcdodds.com/blog/application-state-management-with-react) | Kent C. Dodds | 2020-07-21 | high |
| S20 | [When to break up a component into multiple components](https://kentcdodds.com/blog/when-to-break-up-a-component-into-multiple-components) | Kent C. Dodds | 2019-07-19 | high |
| S21 | [Inversion of Control](https://kentcdodds.com/blog/inversion-of-control) · [Compound Components with React Hooks](https://kentcdodds.com/blog/compound-components-with-react-hooks) | Kent C. Dodds | 2019 | high |
| S22 | [Presentational and Container Components](https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0) (cited only for its 2019 retraction; quote verified in the [LogRocket reprint](https://blog.logrocket.com/how-to-convert-your-existing-redux-containers-to-hooks/) because Medium blocked fetching) | Dan Abramov | 2015 / 2019 note | high |
| S23 | [Writing Resilient Components](https://overreacted.io/writing-resilient-components/) | Dan Abramov | 2019-03-16 | high |
| S24 | [The Two Reacts](https://overreacted.io/the-two-reacts/) | Dan Abramov | 2024-01-04 | high |
| S25 | [Delightful React File/Directory Structure](https://www.joshwcomeau.com/react/file-structure/) | Josh W. Comeau | 2022, updated 2025-12-03 | high |
| S26 | [React Folder Structure in 5 Steps](https://www.robinwieruch.de/react-folder-structure/) | Robin Wieruch | updated 2026-05-05 | high |
| S27 | [Practical React Query](https://tkdodo.eu/blog/practical-react-query) | Dominik Dorfmeister (TkDodo) | 2020, updated 2023-10-21 | high |
| S28 | [Effective React Query Keys](https://tkdodo.eu/blog/effective-react-query-keys) | TkDodo | 2021, updated 2022-04-23 | high |
| S29 | [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) | TkDodo | 2024-01-17 | high |
| S30 | [Modularizing React Applications with Established UI Patterns](https://martinfowler.com/articles/modularizing-react-apps.html) · [Headless Component](https://martinfowler.com/articles/headless-component.html) | Juntao Qiu (martinfowler.com) | 2023 | high |
| S31 | [Screaming Architecture](https://blog.cleancoder.com/uncle-bob/2011/09/30/Screaming-Architecture.html) | Robert C. Martin | 2011-09-30 | high |

### Style guides

| # | Source | Owner | Date | Trust |
|---|---|---|---|---|
| S32 | [Airbnb React/JSX Style Guide](https://github.com/airbnb/javascript/tree/master/react) · [Airbnb JavaScript Style Guide](https://github.com/airbnb/javascript) | Airbnb | React section 2021 (partly pre-hooks) | medium |
| S33 | [Google TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html) | Google | living | high |

### Tooling

| # | Source | Owner | Date | Trust |
|---|---|---|---|---|
| S34 | [JS Boundaries overview](https://www.jsboundaries.dev/docs/overview/) · [rules](https://www.jsboundaries.dev/docs/rules/) · [eslint-plugin-boundaries repo](https://github.com/javierbrea/eslint-plugin-boundaries) | Javier Brea | v7.4.5, 2026-11-25 | primary |
| S35 | [`import/no-restricted-paths`](https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-restricted-paths.md) | eslint-plugin-import | current | primary |
| S36 | [components.json: aliases](https://ui.shadcn.com/docs/components-json) | shadcn/ui | current | high |

### Performance (barrel files)

| # | Source | Owner | Date | Trust |
|---|---|---|---|---|
| S37 | [How we optimized package imports in Next.js](https://vercel.com/blog/how-we-optimized-package-imports-in-next-js) · [`optimizePackageImports` reference](https://nextjs.org/docs/app/api-reference/config/next-config-js/optimizePackageImports) | Shu Ding, Vercel | 2023-10-13 / 2025-12-19 | primary |
| S38 | [Speeding up the JavaScript ecosystem: The barrel file debacle](https://marvinh.dev/blog/speeding-up-javascript-ecosystem-part-7/) | Marvin Hagemeister | 2023-10-08 | high |
| S39 | [Please Stop Using Barrel Files](https://tkdodo.eu/blog/please-stop-using-barrel-files) | TkDodo | 2024-07-26 | high |
| S40 | [How We Achieved 75% Faster Builds by Removing Barrel Files](https://www.atlassian.com/blog/atlassian-engineering/faster-builds-when-removing-barrel-files) | Tim Sebastian, Atlassian | 2025-06-26 | high |
