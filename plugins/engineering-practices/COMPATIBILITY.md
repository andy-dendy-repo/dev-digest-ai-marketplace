# Compatibility

## Claude Code

Verified with Claude Code 2.1.332. Earlier versions have not been tested.

## Dependencies

None. The plugin depends on no other plugin, MCP server or environment variable. The
dependency-cruiser and ESLint setups in the two architecture skills are optional, and use
packages you install in your own project. `typescript-expert` includes an optional Python 3
diagnostic script.

## Stack versions the skills target

Check a library's own documentation if your version differs.

| Skill | Targets |
|---|---|
| `onion-architecture` | TypeScript backends on Node.js; examples use Fastify, Drizzle and Zod; the layer check uses dependency-cruiser |
| `frontend-ui-architecture` | React 19, Next.js 15 App Router, TanStack Query 5; the placement rules apply to other React setups. Lint example: ESLint 9 flat config |
| `fastify-best-practices` | Fastify; running TypeScript through type stripping needs Node.js 22.6 or later |
| `drizzle-orm-patterns` | Drizzle ORM, relations in both v1 and v2 syntax; PostgreSQL, MySQL, SQLite, MSSQL, CockroachDB |
| `postgresql-table-design` | PostgreSQL; features that need a newer version are marked in the text |
| `zod` | Zod 4 |
| `react-best-practices` | React 18 and 19 |
| `react-testing-library` | React Testing Library with Vitest and Mock Service Worker |
| `security` | OWASP Top 10:2025; examples use React, Express, MongoDB and JWT |
| `typescript-expert` | TypeScript 5 |
| `mermaid-diagram` | Mermaid in Markdown renderers such as GitHub |
