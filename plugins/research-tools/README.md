# research-tools

One read-only agent, `research-tools:researcher`, that answers a concrete question about the current
repository or about external sources, and shows its evidence.

## Install
```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace
/plugin install research-tools@dev-digest-ai-marketplace
```

## Use it
```
> Use research-tools:researcher: where are API errors mapped to HTTP status codes in this repo?
> Use research-tools:researcher: does Fastify 5 still support the reply.res alias? Cite the release notes.
```
You get a report with an answer, findings with `file:line` or URL evidence and a confidence level,
sources, and a **Not found** list. A topic without a question ("look at auth") returns clarifying
questions instead of a long, unfocused search.

Other agents can delegate to it, so raw search output stays out of their context: `sdd-engineering`'s
`spec-creator` and `implementation-planner` do.

## What it can't do
It never writes. Claude Code ignores the `hooks` field of agents shipped in plugins, so this plugin
enforces it with a `PreToolUse` hook (`hooks/guard.mjs`) that applies only to this agent: read-only
`git`, `grep`, `ls`, `cat`, `find`, `gh … view|list|diff` and `gh api` GET requests pass, anything else is
blocked. It is a guard rail, not a sandbox.

See [COMPATIBILITY.md](COMPATIBILITY.md) and [CHANGELOG.md](CHANGELOG.md).
