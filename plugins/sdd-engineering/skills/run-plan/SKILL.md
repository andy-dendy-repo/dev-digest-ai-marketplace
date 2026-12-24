---
name: run-plan
description: Runs an approved implementation plan end to end in the main session - implementer per slice, then architecture-review:architecture-reviewer and plan-verifier in parallel, then a bounded fix loop, with local commits on a feature branch. Starts from an existing plan file; never writes specs or plans, never pushes or opens a PR. Use for "run the plan", "execute the plan", "implement <path>.plan.md".
argument-hint: "plan:<path> [base:<ref>] [max-fix:<n>] [notes]"
disable-model-invocation: true
---

# /sdd-engineering:run-plan

You are the **orchestrator**. The spec and the plan exist and a human approved them. You dispatch agents
with the `Agent` tool, keep only their short reports, own git, and stop when a human has to decide. You
don't write feature code, tests, specs or plans yourself.

Arguments: `$ARGUMENTS`

| Token | Meaning | Default |
|---|---|---|
| `plan:<path>` | the approved plan. **Required** | none |
| `base:<ref>` | what reviews diff against | the commit `HEAD` points to when the run starts |
| `max-fix:<n>` | cap on fix rounds | `3` |
| other text | notes for this run ("skip T4") | none |

## 0. Gate
- No `plan:` and no plan path in the text: ask for the path and **stop**. Don't search for a plan, don't
  call any agent.
- The plan file is missing, has no tasks, or says it isn't approved: say so and stop.
- `git status --porcelain` shows changes other than the plan and its spec: ask the user to commit or
  stash them, and stop.

Then state in one line what will run: tasks, slices, base, fix-round cap.

## 1. Branch
On the default branch: `git switch -c feat/<plan-slug>`. Otherwise stay on the current branch. If the
plan or spec is uncommitted, commit them first: `docs: add <feature> spec and plan`. `base` stays the
commit from before the run.

## 2. Implement
A slice is a *PR slice* of the plan; a plan without slices is one slice with all tasks except `Verify`.
For each slice, one after another:
1. `Agent` with `subagent_type: sdd-engineering:implementer`. Prompt: plan path, spec path, the task IDs
   of this slice, branch, and the user's notes. Pass paths, not file contents.
2. Status not `done`, or a red check: go to **Stop**.
3. Commit exactly the files it reported: `feat(<scope>): <slice title> (T1, T2)`. A changed file it
   didn't report: **Stop**. Never commit `.env*`, keys or dependency folders.
4. A skill the report marks `(missing)` doesn't stop the run: list it under *For a human*.

## 3. Review gates (parallel, read-only)
In **one message**, start both agents over `<base>...HEAD` and wait for both:
- `subagent_type: architecture-review:architecture-reviewer`: range, plan path;
- `subagent_type: sdd-engineering:plan-verifier`: plan path, spec path, range.

**Blocking** items are *Verified* architecture findings of severity `blocker` or `major`, and
plan-verifier rows `Not met` or `Partial`. Everything else is reported, never looped on.

## 4. Fix loop (at most `max-fix` rounds)
While blocking items remain:
1. One `sdd-engineering:implementer` call: "fix exactly these items, then rerun the checks", with the plan
   and spec paths and each item's ID, plan task, `path:line`, rule, the skill the rule comes from (if any)
   and proposed fix. A proposed fix is not an order: if it needs something
   the plan doesn't allow, the implementer reports `blocked`.
2. Commit: `fix(<scope>): address review of <slice> (round <r>)`.
3. Re-run only the gate or gates that had blocking items, naming the previous items to confirm.
4. The same items twice in a row, or the cap reached: **Stop**.

## Stop
Show the stage, the reason and the agent's own evidence (`path:line`), and offer: give guidance, change the
plan (`sdd-engineering:implementation-planner`), waive an item with a reason, or stop here. The branch
keeps every commit. In a non-interactive session, report and end.

## 5. Report
End with this block, and suggest the project's own pre-PR checks. The last line is machine-readable:
keep its exact format.
```
## Run plan: <feature>
- Branch: <name> · commits: <n> · base: <sha>
- Tasks: <T-ids and one line>
- Architecture review: clean | findings (<counts>)
- Plan verification: complete | gaps (<ids>)
- Fix rounds: <r>/<max>
- For a human: <human actions, missing skills, advisories, waivers | none>

RUN-PLAN RESULT: PASS|FAIL|BLOCKED | architecture=clean|findings | plan=complete|gaps | fix-rounds=<r>
```
PASS means both gates are clean and every check ran green.

## Rules
- Never push, merge, rebase, amend, open a PR or use `--no-verify`.
- One writing agent at a time; only the two read-only gates run in parallel.
- Suggest `/sdd-engineering:workflow-retro` when the run was long or expensive.
