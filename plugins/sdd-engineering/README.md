# sdd-engineering

Spec-driven development for Claude Code: a request becomes a spec, the spec becomes a plan, the plan
becomes reviewed code. You approve the spec and the plan; agents do the steps between, each with its own
context and one job.

## Install
```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace
/plugin install sdd-engineering@dev-digest-ai-marketplace
```
Its three dependencies come with it. Want only verified releases? Add the stable channel instead:
```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace#stable
/plugin install sdd-engineering@dev-digest-ai-marketplace-stable
```

## The flow
```mermaid
flowchart TD
  R[Request + design sources] --> SC[spec-creator]
  SC -->|blocking questions| R
  SC --> S[/Spec: EARS acceptance criteria/]
  S --> H1{You approve the spec}
  H1 --> IP[implementation-planner]
  IP --> P[/Plan: tasks → AC → tests/]
  P --> H2{You approve the plan}
  H2 --> RP["/sdd-engineering:run-plan"]
  subgraph run[run-plan, on a feature branch]
    RP --> IM[implementer, slice by slice]
    IM --> AR[architecture-reviewer]
    IM --> PV[plan-verifier]
    AR --> F{Blocking items?}
    PV --> F
    F -->|yes, up to max-fix rounds| IM
  end
  F -->|no| DONE[Report. You review and push]
  DONE -.-> WR["/sdd-engineering:workflow-retro"]
```

| Piece | Kind | Job | Model |
|---|---|---|---|
| `spec-creator` | agent | what and why: one spec, blocking questions first, no guesses | opus |
| `implementation-planner` | agent, read-only | how and in what order: tasks mapped to AC-IDs, tests and skills | opus |
| `implementer` | agent | code and tests for the given tasks, runs the project's checks; loads only the skills the tasks name | sonnet |
| `plan-verifier` | agent, read-only | is every task and AC done, and what proves it | sonnet |
| `run-plan` | skill | orchestrates an approved plan to reviewed code | session model |
| `workflow-retro` | skill | tokens, cache and time per agent of a finished run | session model |
| `research-tools:researcher` | dependency | answers the spec's and the plan's open questions | sonnet |
| `architecture-review:architecture-reviewer` | dependency | boundary review inside `run-plan` | sonnet |
| `engineering-practices:*` | dependency | skills the implementer and the reviewer apply | - |

## Run it
```
# 1. Spec: answer its questions, review the file, set "Status: approved" yourself
> Use sdd-engineering:spec-creator to write a spec: export invoices as CSV

# 2. Plan: save the answer as specs/<date>-invoice-csv.plan.md; once you approve it, set
#    "Plan status: approved" in it: run-plan stops on a draft
> Use sdd-engineering:implementation-planner to plan specs/2026-01-15-invoice-csv.md

# 3. Build and review, on a feature branch
/sdd-engineering:run-plan plan:specs/2026-01-15-invoice-csv.plan.md

# 4. Optional: what did it cost?
/sdd-engineering:workflow-retro
```

| `run-plan` input | Default |
|---|---|
| `plan:<path>` | required; without it the skill asks and stops |
| `base:<ref>` | the commit you started from |
| `max-fix:<n>` | 3 |

The report ends with one machine-readable line, handy in scripts:
```
RUN-PLAN RESULT: PASS | architecture=clean | plan=complete | fix-rounds=0
```

## What it won't do
- push, merge, open a pull request, or add dependencies;
- approve a spec or a plan for you;
- hard-wire a project layout: checks and conventions come from your plan, AGENTS.md and CLAUDE.md.

`plan-verifier`, `spec-creator` and `implementation-planner` are kept in their lane by a `PreToolUse` hook
(`hooks/guard.mjs`), because Claude Code ignores the `hooks` field of agents shipped in plugins.

## Known limits
- **Read-only agents can't run a build.** `npm run build` writes files, so the guard blocks it and
  `plan-verifier` reports the item as *Not verifiable*. In *Done when*, name a check that writes nothing,
  such as `npx tsc --noEmit -p tsconfig.json`.
- **Unticked task boxes in the plan can come back as a gap.** `run-plan` then spends a fix round on ticking them.
- **Unattended runs** (`claude -p`) need `Skill` in `--allowedTools`: without it, a skill that requests tools of
  its own, such as `drizzle-orm-patterns`, is denied and reported as missing. Every check has to match a
  rule too, and compound commands or `echo $?` don't: say in your CLAUDE.md that each check runs as one plain command.

## Evals
Behaviour is covered by executable `claude plugin eval` cases in the marketplace repository
([evals/](https://github.com/andy-dendy-repo/dev-digest-ai-marketplace/tree/main/evals)). They aren't part
of the installed plugin.

See [COMPATIBILITY.md](COMPATIBILITY.md) and [CHANGELOG.md](CHANGELOG.md).
