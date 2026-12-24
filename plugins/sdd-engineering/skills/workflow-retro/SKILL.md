---
name: workflow-retro
description: Retrospective of one finished multi-agent Claude Code run - tokens, cache reads, tool calls, duration and parallelism per agent, nested subagents included, read from the session transcripts on disk. Turns the numbers into one to three concrete actions and appends one row to a ledger. Run it manually after a workflow such as run-plan ("workflow retro", "how much did that run cost").
argument-hint: "[--session <id>] [ledger:<path>]"
disable-model-invocation: true
---

# /sdd-engineering:workflow-retro

Measure a finished run and decide what to change before the next one. Read-only on transcripts; the only
file it writes is the ledger (default `docs/retros/ledger.md`, override with `ledger:<path>`).

Arguments: `$ARGUMENTS`

## 1. Collect
From the project root:
```sh
node "${CLAUDE_SKILL_DIR}/scripts/retro.mjs" --deep                  # latest session other than this one
node "${CLAUDE_SKILL_DIR}/scripts/retro.mjs" --session <id> --deep
node "${CLAUDE_SKILL_DIR}/scripts/retro.mjs" --deep --json           # for comparing runs
```
`--deep` includes every subagent transcript; the parent's usage leaves its children out. Run it in a
fresh session right after the workflow, or pass `--session <id>`. Duration is active time: gaps longer
than `--idle-gap` minutes (default 10) are dropped.

## 2. Read the numbers
| Look at | Suggests |
|---|---|
| A file read by 2+ agents | duplicated context: hand over the conclusion instead |
| An agent with more than 25% of input tokens | an overloaded role: split it or narrow what it loads |
| Cache hit below 70% on a long run | an unstable prefix: stable instructions first, volatile data last |
| High cache write on many short subagents | spawn overhead: fewer, larger delegations, or fewer preloaded skills |
| Many retries of one tool or check | a broken handoff or a fact missing from the spec or plan |
| A large model on a checklist role | try a smaller model for that role and compare |

## 3. Decide
Write one to three concrete actions, each naming the file or setting it changes. "Be more efficient" is
not an action. No change needed is a valid result.

## 4. Record
Append one row (create the file with this header if it is missing; never edit old rows):
```
| Date | Feature | Session | Active (min) | Subagents / peak | Input incl. cache (k) | Output (k) | Cache hit | Actions |
|---|---|---|---|---|---|---|---|---|
```
Show the report and the new row to the user. Don't commit.
