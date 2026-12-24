# Cost baseline: one run-plan workflow

**Metric: cost per successful workflow** = the cost of all runs, failed ones included, divided by the number of
runs that passed the quality gate.

| Version | Successful | Cost per successful workflow | min / median / max |
|---|---|---|---|
| 1.0.0 (baseline) | 3 of 3 | **$0.391** | $0.372 / $0.395 / $0.405 |

Costs are Claude Code's list-price estimate (`total_cost_usd`), not an invoice.

## What one workflow is
`/sdd-engineering:run-plan` on [bench/fixture](../bench/fixture): a small TypeScript library with an approved
spec (2 acceptance criteria) and an approved plan (2 tasks plus verification). The run implements an order
importer with Zod, writes its tests, commits, and passes both review gates.

## Quality gate
A run counts as successful only if all of these hold. The script decides, not the agents:
1. hidden tests pass; the agents never see them ([bench/hidden](../bench/hidden));
2. the run's own tests and the type check pass;
3. only files named in the plan changed;
4. `architecture-reviewer` is clean, `plan-verifier` is complete, and the workflow reports `PASS`.

An optimization is accepted only if the success rate doesn't drop and the evals stay green.

## Method
- `node scripts/bench.mjs --arm <label> --ref <commit or tag>`: 3 runs, started together in separate folders.
- Same in every arm: fixture, prompt, model (`sonnet` for the session and all three agents, which resolved to
  `claude-sonnet-5-5`), effort `medium`, Claude Code 2.1.332, tool permissions. Personal settings and MCP
  servers are off.
- At least 6 minutes without other runs of these agents before an arm, so no arm profits from the
  prompt cache of an earlier one.
- Every run is in [bench/results](../bench/results), with tokens per agent.

## Where the money goes in 1.0.0
Mean of the three runs, tokens:

| Agent | Cache write | Cache read | Output |
|---|---|---|---|
| main session | 20.2k | 219k | 1.5k |
| **implementer** | **48.9k** | **227k** | **3.4k** |
| architecture-reviewer | 14.8k | 60k | 1.3k |
| plan-verifier | 5.7k | 20k | 2.2k |

The implementer writes more to the cache than the other three together. Its first request is already about
45k tokens, before it has read a file, because its definition preloads nine skills. This task needs one: Zod.

## Next: one optimization
Hypothesis for 1.1.0: if the implementer loads only the skills its task names, the cost per successful
workflow drops and the quality gate still holds. Nothing else changes in that release.
