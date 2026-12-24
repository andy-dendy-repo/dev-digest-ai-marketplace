#!/usr/bin/env node
// Turns an aggregate-result.json of `claude plugin eval` into a short Markdown report for docs/evals/.
// Usage: node scripts/eval-report.mjs <aggregate-result.json> "<title>" > docs/evals/<name>.md
import { readJson } from "./lib/repo.mjs";

const [file, title] = process.argv.slice(2);
const r = readJson(file);
const green = r.cases.length > 0 && !r.partial && r.cases.every((c) => c.aggregates.score === 1);
console.log(`# ${title}\n`);
console.log(`Result: **${green ? "green" : "red"}** · ${r.startedAt.slice(0, 10)} · Claude Code ${r.claudeVersion} · $${r.costUsd.toFixed(2)} · ${Math.round(r.durationSeconds)} s\n`);
console.log("| Case | Score | Runs | Failed checks |\n|---|---|---|---|");
for (const c of r.cases) {
  const failed = new Set();
  for (const run of c.arms.with) {
    for (const g of run.graders) if (!g.passed) failed.add(g.name);
    if (run.error) failed.add(`error: ${String(run.error).split("\n")[0]}`);
  }
  console.log(`| ${c.name} | ${c.aggregates.score.toFixed(2)} | ${c.arms.with.length} | ${[...failed].join(", ") || "none"} |`);
}
