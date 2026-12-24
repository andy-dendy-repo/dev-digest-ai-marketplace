# onion-architecture

Which ring each backend file belongs to, which way imports may point, and where ports,
repositories, adapters and Zod parsing live. The rules are stated as roles, so they apply to
any TypeScript backend; Fastify, Drizzle and Zod serve as the worked examples.

The agent-facing rules are in [SKILL.md](SKILL.md). This README is for people.

## Files

| File | For |
|---|---|
| [SKILL.md](SKILL.md) | The rules the agent loads: project mapping, rings, recipes, layer check |
| [references/](references/) | Per-tool rules: Fastify, Drizzle, Zod, adapters/DI, pure engine packages, tests |
| [examples.md](examples.md) | Bad/good pairs |
| [references.md](references.md) | The sources behind the rules |
| [assets/depcruise.cjs](assets/depcruise.cjs) | dependency-cruiser template; copy it and adapt the marked paths |

## Adapting it to a project

- Document your ring-to-path mapping in the project's `AGENTS.md` or `CLAUDE.md`. The skill
  reads it first, and it wins over the defaults here.
- Copy `assets/depcruise.cjs` into the project, edit the constants marked `ADAPT`, and run it
  in CI. Keep project-specific rules in that copy, not in the skill.

The skill is versioned with the `engineering-practices` plugin.
