import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { bashReason, decide } from "../plugins/sdd-engineering/hooks/guard.mjs";

const GUARD = new URL("../plugins/sdd-engineering/hooks/guard.mjs", import.meta.url).pathname;
const opts = { cwd: "/repo", root: "/repo" };

test("read and check commands are allowed", () => {
  for (const c of [
    "git status", "git diff --name-only main...HEAD", "git log --oneline -5 | head -3", "git ls-files --others --exclude-standard",
    "grep -rn 'a|b' src", "cat a.ts | grep -n x | wc -l", "sed -n '1,40p' src/a.ts", "find . -name '*.ts'",
    "npm test 2>&1 | tail -20", "npm run typecheck && npm run lint", "npm run test:unit", "cd packages/api && npx tsc --noEmit",
    "node --test test/a.test.mjs", "pnpm exec vitest run src/a.test.ts", "dotnet test", "go test ./...", "ls -la; git branch --show-current",
    "npm test > /dev/null", "git show HEAD:src/a.ts",
  ]) assert.equal(bashReason(c, opts), null, c);
});

test("writing, network, escaping and shell tricks are blocked", () => {
  for (const c of [
    "touch x", "rm -rf .", "echo hi > a.txt", "echo hi >> a.txt", "cat a | tee b", "git commit -m x", "git checkout .", "git push",
    "git branch new", "git -c core.pager=x log", "git diff --output=x", "git grep -Oless x", "npm install", "npm run build", "npm run deploy",
    "npx tsc", "npx cowsay hi", "npx eslint --fix .", "vitest", "find . -delete", "find . -exec rm {} ;", "sed -i s/a/b/ f", "sort -o f f",
    "sort --compress-program=sh f", "uniq a b", "echo $(whoami)", "echo `whoami`", "ls & rm x", "ls\nrm x", "cd .. && ls", "cd /etc && ls",
    "node -e 1", "curl https://example.com", "xargs rm", "env FOO=1 sh", "FOO=1 npm test", "gh pr list", "echo a 1> f", "",
  ]) {
    assert.notEqual(bashReason(c, opts), null, JSON.stringify(c));
  }
});

test("gh reads are for the researcher only", () => {
  const research = { ...opts, profile: "research" };
  assert.equal(bashReason("gh pr view 1", research), null);
  assert.equal(bashReason("gh api repos/a/b", research), null);
  assert.notEqual(bashReason("gh pr merge 1", research), null);
  assert.notEqual(bashReason("gh api -X DELETE repos/a/b", research), null);
});

const call = (agent_type, tool_name, tool_input) => decide({ agent_type, tool_name, tool_input, cwd: "/repo" }, "sdd-engineering", "/repo");

test("only this plugin's agents are guarded", () => {
  const rm = { command: "rm -rf x" };
  assert.equal(call(undefined, "Bash", rm), null);
  assert.equal(call("implementer", "Bash", rm), null);
  assert.equal(call("sdd-engineering:implementer", "Bash", rm), null);
  assert.equal(call("research-tools:researcher", "Bash", rm), null);
  assert.equal(call("constructor", "Bash", rm), null);
  assert.ok(call("sdd-engineering:plan-verifier", "Bash", rm));
});

test("agent spawning and write scope", () => {
  assert.equal(call("sdd-engineering:spec-creator", "Agent", { subagent_type: "research-tools:researcher" }), null);
  assert.ok(call("sdd-engineering:spec-creator", "Agent", { subagent_type: "general-purpose" }));
  assert.ok(call("sdd-engineering:implementation-planner", "Agent", {}));
  assert.ok(call("sdd-engineering:plan-verifier", "Write", { file_path: "/repo/a.md" }));
  assert.equal(call("sdd-engineering:spec-creator", "Write", { file_path: "/repo/specs/a.md" }), null);
  for (const f of ["/repo/specs/a.plan.md", "/repo/README.md", "/repo/src/a.ts", "/etc/a.md", "../a.md"])
    assert.ok(call("sdd-engineering:spec-creator", "Write", { file_path: f }), f);
});

test("hook process: exit 2 with a reason, exit 0 otherwise", () => {
  const run = (payload) => spawnSync("node", [GUARD, "sdd-engineering"], { input: payload, encoding: "utf8" });
  const blocked = run(JSON.stringify({ agent_type: "sdd-engineering:plan-verifier", tool_name: "Bash", tool_input: { command: "touch x" } }));
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /blocked/);
  assert.equal(run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "touch x" } })).status, 0);
  assert.equal(run("not json").status, 0);
});
