# Cost baseline: one run-plan workflow

**Metric: cost per successful workflow** = the cost of all runs, failed ones included, divided by the number of
runs that passed the quality gate.

| Version | Successful | Cost per successful workflow | min / median / max |
|---|---|---|---|
| 1.0.0 (baseline) | 3 of 3 | **$0.394** | $0.388 / $0.391 / $0.405 |
| 1.1.0 (one optimization) | 3 of 3 | **$0.292** | $0.268 / $0.292 / $0.315 |

**1.1.0 costs 26% less per successful workflow, and every run still passes the quality gate.** The dearest 1.1.0
run is cheaper than the cheapest 1.0.0 run.

Costs are Claude Code's list-price estimate (`total_cost_usd`), not an invoice.

## What one workflow is
`/sdd-engineering:run-plan` on [bench/fixture](../bench/fixture): a small TypeScript library with an approved
spec (2 acceptance criteria) and an approved plan (2 tasks plus verification). The run implements an order
importer with Zod, writes its tests, commits, and passes both review gates.

## Quality gate
A run counts as successful only if all of these hold. `scripts/bench.mjs` checks them after the run:
1. hidden tests pass; the agents never see them ([bench/hidden](../bench/hidden));
2. the run's own tests and the type check pass;
3. only files named in the plan changed;
4. `architecture-reviewer` reports `clean`, `plan-verifier` reports `complete` (read from their own reports, not
   from the orchestrator's summary), and the workflow ends with `PASS`.

An optimization is accepted only if the success rate doesn't drop and the evals stay green.

## Method
- `node scripts/bench.mjs --arm <label> --ref <commit or tag>`: 3 runs, started together in separate folders.
- Same in every arm: fixture, prompt, model (`sonnet` for the session and all three agents, which resolved to
  `claude-sonnet-5-5`), effort `medium`, Claude Code 2.1.332, tool permissions. Personal settings and MCP
  servers are off. One extra plugin, `mattpocock-skills@1.3.2`, is turned on by an organization policy and can't
  be switched off here. It adds the same context to every run; each result lists it under `otherPlugins`.
- At least 6 minutes without other runs of these agents before an arm, so the subagents' 5-minute prompt cache
  is empty. The main session's prefix is cached for longer: it starts with the same 13.9k cached tokens in every run.
- 1.0.0 was measured on commit `c177974` and 1.1.0 on `e743487`. Later commits on both branches change documents only.
- An earlier 1.0.0 arm, taken before review fixes to the guard hook, gave $0.391. An earlier
  1.1.0 arm, before review fixes to the fix loop, gave $0.305 (23% less). Both had 3 of 3 successes.
- Every run is in [bench/results](../bench/results), with tokens per agent.

## Where the money goes in 1.0.0
Mean of the three runs, tokens:

| Agent | Cache write | Cache read | Output |
|---|---|---|---|
| main session | 20.0k | 228k | 1.5k |
| **implementer** | **49.9k** | **280k** | **3.3k** |
| architecture-reviewer | 14.0k | 54k | 1.1k |
| plan-verifier | 5.6k | 20k | 2.2k |

The implementer writes more to the cache than the other three together. Its first request is already about
45k tokens, before it has read a file, because its definition preloads nine skills. This task needs one: Zod.

## The optimization in 1.1.0
`implementer` no longer preloads skills. Before its first edit it loads the skills its tasks name, through the
`Skill` tool, and lists them in its report. `run-plan` changed only to support that: it names the task and the skill
of each item in a fix round and passes on missing skills. The three dependencies stayed at 1.0.0.

| Implementer, mean of three runs | 1.0.0 | 1.1.0 |
|---|---|---|
| Size of the first request | 45.6k | 13.2k |
| Cache write | 49.9k | 16.3k |
| Cache read | 280k | 90k |
| Output | 3.3k | 3.3k |

The other agents stayed about the same, so the saving comes from the implementer.

**Quality:**
- The benchmark gate passed in all three runs, with no fix rounds. All three reports say
  `Skills loaded: engineering-practices:zod`.
- The new evals `implementer-task-skills` and `implementer-fix-round-skills` are
  [red on 1.0.0](evals/implementer-skills-on-1.0.0.md) (0 of 3 runs each) and
  [green on 1.1.0](evals/implementer-skills-on-1.1.0.md) (3 of 3 runs each).
- The [smoke evals](evals/sdd-engineering-1.1.0-smoke.md) stay green.

**Decision:** accepted.

## What this doesn't show
- Three runs per arm on one small task. Read the 26% as "clearly cheaper here", not as a precise rate.
- No benchmark run needed a fix round, so the cost of the fix loop isn't measured.
- The task needs one skill. A task that names several loads several, and saves less.
- Parallel runs partly share the prompt cache, and by chance not equally: one of the three implementers in 1.0.0
  and two in 1.1.0 read about 6k tokens that another run had written. The 1.1.0 run without that help is the
  dearest one, $0.315, still 19% below the cheapest 1.0.0 run.
- If a plan names too few skills, the implementer now works without them. Before, it had all nine.
