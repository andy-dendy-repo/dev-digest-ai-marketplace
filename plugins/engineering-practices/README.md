# Engineering Practices

Eleven skills that give Claude Code working knowledge of a modern TypeScript stack: where code
belongs, how to write it, how to test it, and what to check for security. They contain
instructions and reference material only: no hooks, agents or MCP servers.

The skills are project-neutral. The two architecture skills start by reading your project's own
layout and conventions, and those win over the skills' defaults.

## Install

```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace
/plugin install engineering-practices@dev-digest-ai-marketplace
```

## Skills

Claude loads a skill when a task matches its description. To load one yourself, type its full
name, for example `/engineering-practices:zod`.

| Skill | Applies when you… |
|---|---|
| `engineering-practices:onion-architecture` | add or change a backend route, use case, repository, adapter or engine package, or review backend layering |
| `engineering-practices:frontend-ui-architecture` | create, move, split or review a component, hook, helper, constant or query in a React/Next.js client |
| `engineering-practices:fastify-best-practices` | build, configure or debug a Fastify server |
| `engineering-practices:drizzle-orm-patterns` | define a Drizzle schema, write queries, transactions or migrations |
| `engineering-practices:postgresql-table-design` | design or review a PostgreSQL schema, indexes or constraints |
| `engineering-practices:zod` | define Zod schemas, parse input or infer types |
| `engineering-practices:react-best-practices` | write, review or refactor React components, hooks and state |
| `engineering-practices:react-testing-library` | write, review or set up React component and hook tests with Vitest |
| `engineering-practices:security` | review code for vulnerabilities, or handle auth, user input, uploads or secrets |
| `engineering-practices:typescript-expert` | solve type-level problems, slow type checks, tooling or migration questions |
| `engineering-practices:mermaid-diagram` | visualise a workflow, architecture, data model or state machine in Markdown |

`onion-architecture` also ships a dependency-cruiser template
([depcruise.cjs](skills/onion-architecture/assets/depcruise.cjs)) that you can copy into a
project and adapt, so the layering rules run in CI.

## Use the skills from another plugin

An agent in another plugin can preload these skills by their namespaced names:

```yaml
---
name: backend-implementer
description: Implements backend changes
skills:
  - engineering-practices:onion-architecture
  - engineering-practices:zod
---
```

List `engineering-practices` under `dependencies` in that plugin's `plugin.json`, so that the
skills are installed with it.

## More

- [CHANGELOG.md](CHANGELOG.md): version history
- [COMPATIBILITY.md](COMPATIBILITY.md): Claude Code version and the stack versions the skills target
- [NOTICE.md](NOTICE.md): where each skill comes from, and its license
