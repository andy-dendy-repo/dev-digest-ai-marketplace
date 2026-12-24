# architecture-review

One read-only agent, `architecture-review:architecture-reviewer`, that checks whether a change respects
the project's layers, dependency direction and import rules. Every finding names a rule and a `file:line`.

## Install
```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace
/plugin install architecture-review@dev-digest-ai-marketplace
```
This also installs `engineering-practices`, whose `onion-architecture` and `frontend-ui-architecture`
skills the agent preloads.

## Use it
```
> Use architecture-review:architecture-reviewer to review main...HEAD
> Use architecture-review:architecture-reviewer to review main...HEAD, contracts:docs/architecture.md
```
`sdd-engineering`'s `/sdd-engineering:run-plan` runs it as a gate.

## Which rules it applies
1. contracts you pass (`contracts:<path>` or inline);
2. the architecture your project documents: AGENTS.md, CLAUDE.md, ADRs, dependency-cruiser or ESLint
   boundary rules, which it also runs;
3. the two preloaded skills, only where the code already has that structure.

It doesn't ask a small project for layers it never had, lists older debt separately, and doesn't comment
on style, security or performance.

## What it can't do
It never writes: a `PreToolUse` hook (`hooks/guard.mjs`) limits its Bash to read commands and the
project's typecheck, lint and test scripts. It can't install dependencies, so a missing `node_modules`
shows up under *Not checked*.

See [COMPATIBILITY.md](COMPATIBILITY.md) and [CHANGELOG.md](CHANGELOG.md).
