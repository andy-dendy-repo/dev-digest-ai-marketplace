#!/usr/bin/env node
// Cost experiment: runs the run-plan workflow on bench/fixture N times against one version of the
// plugins and reports the cost per successful workflow. See docs/COST-BASELINE.md.
//
//   node scripts/bench.mjs --arm <label> [--ref <git ref>] [--runs 3] [--max-usd 3] [--model sonnet]
//
// --ref takes plugins/ from that commit or tag (default: the working tree). Runs start together, so no
// run warms the prompt cache for a later one. Raw traces stay in bench/.runs (gitignored); the summary
// in bench/results/<arm>.json holds no paths, ids or account data. Spends real tokens.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const arm = opt("arm");
if (!arm || !/^[\w.-]+$/.test(arm)) {
  console.error("usage: node scripts/bench.mjs --arm <label> [--ref <git ref>] [--runs 3] [--max-usd 3] [--model sonnet]");
  process.exit(1);
}
const ref = opt("ref");
const runs = Number(opt("runs", 3));
const maxUsd = opt("max-usd", "3");
const model = opt("model", "sonnet");
const PLUGINS = ["engineering-practices", "research-tools", "architecture-review", "sdd-engineering"];
const PLANNED = new Set(["src/import/import-order.ts", "test/import-order.test.ts", "src/import/.gitkeep", "specs/import-order.md", "specs/import-order.plan.md"]);
const TOOLS = "Agent,Read,Grep,Glob,Edit,Write,Bash(git *),Bash(npm test*),Bash(npm run *),Bash(npx tsc*),Bash(node --test*),Bash(ls *),Bash(cat *),Bash(grep *),Bash(find *),Bash(head *),Bash(tail *),Bash(sed -n *),Bash(wc *)";

const sh = (cmd, args, cwd, extra = {}) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...extra });
const work = realpathSync(mkdtempSync(join(tmpdir(), "sdd-bench-")));

// Plugins under test: a clean copy, so nothing from this repository leaks into the run.
const pluginRoot = join(work, "plugins-src");
mkdirSync(pluginRoot);
if (ref) execFileSync("sh", ["-c", `git archive "$1" plugins | tar -x -C "$2"`, "sh", ref, pluginRoot], { cwd: ROOT });
else cpSync(join(ROOT, "plugins"), join(pluginRoot, "plugins"), { recursive: true });
const versions = Object.fromEntries(
  PLUGINS.map((p) => [p, JSON.parse(readFileSync(join(pluginRoot, "plugins", p, ".claude-plugin/plugin.json"), "utf8")).version]),
);

const template = join(work, "template");
cpSync(join(ROOT, "bench/fixture"), template, { recursive: true });
sh("npm", ["ci", "--no-audit", "--no-fund", "--silent"], template);

// The child must not inherit this session's identity, effort or telemetry settings.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|AI_AGENT|OTEL_)/.test(k)));
env.DISABLE_AUTOUPDATER = "1";

const parseLine = (l) => {
  try {
    return [JSON.parse(l)];
  } catch {
    return []; // an empty or cut-off line must not lose the cost of the whole run
  }
};
const mask = (e) => String(e?.message ?? e).split("\n")[0].replaceAll(work, "<work>").replaceAll(ROOT, "<repo>").replaceAll(homedir(), "~");

async function run(n) {
  const cwd = join(work, `run-${n}`);
  cpSync(template, cwd, { recursive: true });
  const git = (...a) => sh("git", a, cwd);
  git("init", "-q", "-b", "main");
  git("config", "user.name", "bench");
  git("config", "user.email", "bench@example.com");
  git("add", "-A");
  git("commit", "-qm", "chore: fixture");
  const base = git("rev-parse", "HEAD").trim();

  const args = [
    "-p", "/sdd-engineering:run-plan plan:specs/import-order.plan.md",
    "--model", model, "--effort", "medium", "--max-budget-usd", maxUsd, "--setting-sources", "project", "--strict-mcp-config",
    ...PLUGINS.flatMap((p) => ["--plugin-dir", join(pluginRoot, "plugins", p)]),
    "--allowedTools", TOOLS, "--output-format", "stream-json", "--verbose",
  ];
  const started = Date.now();
  const lines = await new Promise((done, fail) => {
    const child = spawn("claude", args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", fail);
    child.on("close", () => {
      const raw = join(ROOT, "bench/.runs", arm);
      mkdirSync(raw, { recursive: true });
      writeFileSync(join(raw, `${n}.jsonl`), out);
      writeFileSync(join(raw, `${n}.err`), err);
      done(out.split("\n").flatMap(parseLine));
    });
  });
  const init = lines.find((l) => l.type === "system" && l.subtype === "init");
  const result = lines.filter((l) => l.type === "result").at(-1) ?? {};
  const text = result.result ?? "";
  const verdict = text.match(/RUN-PLAN RESULT:.*/)?.[0]?.replace(/[*`]/g, "").trim() ?? null;

  // The last verdict of each reviewer, from its own report and not from the orchestrator's summary.
  const reviews = {};
  for (const l of lines) {
    const own = l.type === "assistant" && l.subagent_type && JSON.stringify(l.message?.content ?? "").match(/Verdict: \**(\w+)/);
    if (own) reviews[l.subagent_type] = own[1];
  }

  // Quality gate, decided by this script and never by the agents alone.
  const changed = [...new Set([...git("diff", "--name-only", base).split("\n"), ...git("ls-files", "--others", "--exclude-standard").split("\n")].filter(Boolean))].sort();
  const unplanned = changed.filter((f) => !PLANNED.has(f));
  const check = (cmd, a) => {
    try {
      sh(cmd, a, cwd);
      return true;
    } catch {
      return false;
    }
  };
  const ownTests = check("npm", ["test"]);
  const typecheck = check("npm", ["run", "typecheck"]);
  cpSync(join(ROOT, "bench/hidden/import-order.hidden.test.ts"), join(cwd, "test/import-order.hidden.test.ts"));
  const hiddenTests = check("node", ["--test", "test/import-order.hidden.test.ts"]);
  const gate = {
    ownTests, typecheck, hiddenTests,
    onlyPlannedFiles: changed.includes("src/import/import-order.ts") && unplanned.length === 0,
    gatesClean: reviews["architecture-review:architecture-reviewer"] === "clean" && reviews["sdd-engineering:plan-verifier"] === "complete",
    workflowPass: /RESULT: PASS\b/.test(verdict ?? ""),
  };

  // Tokens per agent, from the transcripts.
  const projectDir = join(homedir(), ".claude/projects", cwd.replace(/[^A-Za-z0-9]/g, "-"));
  let agents = [];
  let agentsError;
  if (init && existsSync(projectDir)) try {
    const retro = JSON.parse(sh("node", [join(ROOT, "plugins/sdd-engineering/skills/workflow-retro/scripts/retro.mjs"), "--session", init.session_id, "--deep", "--json", "--project-dir", projectDir], cwd));
    agents = retro.rows.map(({ agentType, turns, toolCalls, toolCounts, input, cacheWrite, cacheRead, output }) => ({ agent: agentType, turns, toolCalls, toolCounts, input, cacheWrite, cacheRead, output }));
  } catch (e) {
    agentsError = mask(e); // the run is paid for: keep its cost and gate
  }
  return {
    run: n, success: Object.values(gate).every(Boolean), costUsd: result.total_cost_usd ?? null, durationS: Math.round((Date.now() - started) / 1000),
    verdict, reviews, gate, unplanned, endedBy: result.subtype ?? "no result",
    activePlugins: (init?.plugins ?? []).filter((p) => PLUGINS.includes(p.name)).map((p) => `${p.name}@${p.version}`),
    // Plugins this script did not ask for, for example ones an organization's policy turns on. They cost
    // context, so arms are comparable only when this list is the same.
    otherPlugins: (init?.plugins ?? []).filter((p) => !PLUGINS.includes(p.name) && p.path !== "builtin").map((p) => `${p.name}@${p.version}`),
    models: Object.fromEntries(Object.entries(result.modelUsage ?? {}).map(([m, u]) => [m, { input: u.inputTokens, output: u.outputTokens, cacheRead: u.cacheReadInputTokens, cacheWrite: u.cacheCreationInputTokens, costUsd: u.costUSD }])),
    agents, ...(agentsError && { agentsError }), claudeCode: init?.claude_code_version,
  };
}

console.log(`arm ${arm}: ${runs} run(s), sdd-engineering ${versions["sdd-engineering"]}, model ${model}, cap $${maxUsd} per run\nwork dir ${work}`);
const settled = await Promise.allSettled(Array.from({ length: runs }, (_, i) => run(i + 1)));
const results = settled.map((s, i) => (s.status === "fulfilled" ? s.value : { run: i + 1, success: false, costUsd: null, error: mask(s.reason) }));
const costs = results.map((r) => r.costUsd ?? 0);
const sorted = [...costs].sort((a, b) => a - b);
const successes = results.filter((r) => r.success).length;
const total = costs.reduce((a, b) => a + b, 0);
const unknownCost = results.filter((r) => r.costUsd == null).length; // then the total is only a lower bound
const summary = {
  arm, date: new Date().toISOString().slice(0, 10), model, versions, runs: results.length, successes, totalCostUsd: total, unknownCost,
  costPerSuccessUsd: successes && !unknownCost ? total / successes : null,
  minUsd: sorted[0], medianUsd: sorted[Math.floor((sorted.length - 1) / 2)], maxUsd: sorted.at(-1), results,
};
mkdirSync(join(ROOT, "bench/results"), { recursive: true });
writeFileSync(join(ROOT, "bench/results", `${arm}.json`), JSON.stringify(summary, null, 2) + "\n");
for (const r of results) console.log(`run ${r.run}: ${r.success ? "ok  " : "FAIL"} $${r.costUsd?.toFixed(3)} ${r.durationS}s ${r.verdict ?? r.error ?? r.endedBy} ${JSON.stringify(r.gate ?? {})}`);
if (unknownCost) console.log(`${unknownCost} run(s) without a reported cost: the arm is not usable`);
console.log(`total $${total.toFixed(3)} / ${successes} successful = ${successes ? `$${(total / successes).toFixed(3)}` : "n/a"} per successful workflow`);
