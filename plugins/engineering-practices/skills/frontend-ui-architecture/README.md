# frontend-ui-architecture

Where code lives in a React or Next.js client and why: component placement and folder anatomy,
when to split a component, where constants, helpers, `lib/` modules, hooks and query code go,
how business logic is layered, and import direction, aliases, barrels, exports and file naming.

The agent-facing rules are in [SKILL.md](SKILL.md). This README is for people.

## Files

| File | For |
|---|---|
| [SKILL.md](SKILL.md) | The rules the agent loads: project mapping, placement table, rules per topic, checklist |
| [references/research-notes.md](references/research-notes.md) | Takeaways per question, disagreements between sources, and the source list behind the `[Sn]` tags |
| [references/lint-rules.md](references/lint-rules.md) | An ESLint starting point for the mechanical rules |

## What it does not cover

- `engineering-practices:react-best-practices`: hook misuse, state anti-patterns, rendering performance
- `engineering-practices:react-testing-library`: how to write tests (this skill only says where they go)
- Next.js APIs, RSC mechanics, metadata and route handlers: see the [Next.js docs](https://nextjs.org/docs)

## Defaults, where sources disagree

A project's documented convention overrides every row.

| Question | Default | Why |
|---|---|---|
| Folder layout | Route-private `_components/<Name>/` → shared `components/<kebab>/` → design system | Matches Next's colocation model [S7] and "promote on reuse" [S15][S26] |
| Barrels | A one-line explicit `index.ts` per component is fine. No `export *` or aggregating barrels | Barrels cost performance at scale [S37]-[S40]; a per-component index is the FSD-sanctioned form [S15] |
| TanStack Query layout | One file per API domain with a key factory, `queryOptions` and thin hooks | [S28][S29] |
| Container/presentational | Not used: logic goes to custom hooks | Withdrawn by its author in 2019 [S22], replaced by hooks [S3] |
| Size limits | None; split on concrete signals | No authoritative source gives a number [S2][S14][S20] |
| `lib/` meaning | Cross-route non-UI code; no `utils/` bucket | Sources disagree [S14][S16][S26][S36]; avoids a dumping ground [S17] |
| Enums | `as const` objects or unions with `satisfies` | [S12][S33] |
| Imports | Alias outside the component folder, relative only inside it | [S10][S14][S25] |
| Exports | Named; default only where the framework requires it | [S33][S7] |
| File naming | Keep what the project has | Sources split [S14][S26][S32]; consistency wins [S7] |

The skill is versioned with the `engineering-practices` plugin.
