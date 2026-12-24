# Specification: the four plugins

Status: implemented

## Goal
Take the spec-driven workflow out of the product repository it grew in, so that any project can install it,
with a version, dependencies, and a way back.

## Split
One plugin per reason to install it. A plugin is a dependency when something else reuses it.

| Plugin | Why it is separate |
|---|---|
| `engineering-practices` | Skills useful on their own; used by the implementer, the planner and the reviewer |
| `research-tools` | A researcher is useful without spec-driven development |
| `architecture-review` | A review gate for any change, planned or not |
| `sdd-engineering` | The workflow. Nothing depends on it |

## Requirements
- AC-1: `sdd-engineering` works in a project that has none of the source project's files.
- AC-2: Installing it installs and enables the other three, with no errors in `claude plugin list --json`.
- AC-3: No plugin contains paths, commands, names or tools of the source project.
- AC-4: Read-only agents can't write, although plugin agents can't declare hooks.
- AC-5: `run-plan` needs an approved plan, stops without one, and never pushes.
- AC-6: Dependencies are referenced by full name and by a SemVer range.
- AC-7 (1.1.0): `implementer` loads the skills its tasks name, no others, and lists them in its report.

| AC | Checked by |
|---|---|
| 1 | installation in a separate repository, `scripts/bench.mjs` (plugins and fixture in a temporary folder) |
| 2 | `scripts/channel.mjs verify` |
| 3, 6 | `scripts/validate.mjs` |
| 4 | `scripts/guard.test.mjs`, eval `verifier-finds-gap` |
| 5 | eval `run-plan-needs-a-plan` |
| 7 | evals `implementer-task-skills` and `implementer-fix-round-skills`: red on 1.0.0, green on 1.1.0 ([reports](evals/)) |

## Decisions
- **Guard as a plugin hook.** Claude Code ignores `hooks` in the frontmatter of plugin agents. The guard is a
  `PreToolUse` hook of the plugin that reads `agent_type` and acts only for its own agents.
- **The guard is copied, not shared.** Each plugin is cached on its own. The validator compares the copies.
- **`run-plan` starts from a plan.** Specs and plans need a human decision, so they stay separate steps.
- **Evals live in `evals/`, not in the plugin.** `claude plugin eval` loads only plugins under the folder it is
  started in, and these cases need all four.

## Left out on purpose
- `next-best-practices`: its upstream repository has no license, and its authors retired the skill.
- Test-writing, documentation and pre-PR review agents: tied to the source project's process.
