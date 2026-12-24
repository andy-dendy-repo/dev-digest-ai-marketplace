#!/usr/bin/env node
// PreToolUse guard for this plugin's read-only subagents.
//
// Claude Code ignores the `hooks` frontmatter field of agents shipped by a plugin, so the guard is
// wired in the plugin's hooks/hooks.json and decides by the hook payload's `agent_type`. It acts only
// for the agents listed in AGENTS whose namespace is the plugin named in argv[2]; the main
// conversation and every other agent pass straight through.
//
// The same file ships in every plugin that needs it (a plugin is copied to the cache on its own, so
// files can't be shared); scripts/validate.mjs fails when the copies differ.
//
// Exit 0 = allow (normal permission rules still apply). Exit 2 = block; stderr goes to the agent.
// This is a guard rail against accidental writes, not a sandbox: allowed test commands run project code.
import { readFileSync } from "node:fs";
import { basename, isAbsolute, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const AGENTS = {
  "sdd-engineering:spec-creator": { bash: "read", agents: ["research-tools:researcher"], write: "spec" },
  "sdd-engineering:implementation-planner": { bash: "read", agents: ["research-tools:researcher"], write: "none" },
  "sdd-engineering:plan-verifier": { bash: "read", agents: [], write: "none" },
  "architecture-review:architecture-reviewer": { bash: "read", agents: [], write: "none" },
  "research-tools:researcher": { bash: "research", agents: [], write: "none" },
};

// ---------- shell splitter (deliberately small: anything clever is rejected) ----------
const OPERATORS = ["&&", "||", "|", ";"];
const HARMLESS_REDIRECT = /^(?:2>&1|[12]?>\s*\/dev\/null|&>\s*\/dev\/null)(?=\s|$|[|;&])/;

/** Splits a command into segments of literal words, or returns { error }. */
export function parse(command) {
  if (/[\n\r\0]/.test(command)) return { error: "newlines are not allowed" };
  const segments = [[]];
  let word = "";
  let open = false;
  const push = () => {
    if (open) segments.at(-1).push(word);
    word = "";
    open = false;
  };
  for (let i = 0; i < command.length; ) {
    const rest = command.slice(i);
    const c = command[i];
    if (c === "'" || c === '"') {
      const end = command.indexOf(c, i + 1);
      if (end < 0) return { error: "unterminated quote" };
      const text = c === '"' ? command.slice(i + 1, end).replaceAll("$?", "0") : command.slice(i + 1, end); // $? is only a number
      // Between double quotes the shell keeps a backslash literal unless one of $ ` " \ follows it.
      if (c === '"' && /[$`]|\\(?:\\|$)/.test(text)) return { error: "`$`, a backtick or an escaped character inside double quotes; use single quotes" };
      word += text;
      open = true;
      i = end + 1;
      continue;
    }
    if (/\s/.test(c)) {
      push();
      i++;
      continue;
    }
    const redirect = !open && rest.match(HARMLESS_REDIRECT);
    if (redirect) {
      i += redirect[0].length;
      continue;
    }
    if (rest.startsWith("$?")) {
      word += "0";
      open = true;
      i += 2;
      continue;
    }
    const op = OPERATORS.find((o) => rest.startsWith(o));
    if (op) {
      push();
      segments.push([]);
      i += op.length;
      continue;
    }
    if ("<>()`$\\#&{}".includes(c)) return { error: `shell metacharacter "${c}"` };
    word += c;
    open = true;
    i++;
  }
  push();
  if (segments.length > 1 && segments.at(-1).length === 0) segments.pop();
  if (segments.some((s) => s.length === 0)) return { error: "empty command segment" };
  return { segments };
}

// ---------- allowlist ----------
const GIT_READ = new Set([
  "status", "diff", "log", "show", "blame", "ls-files", "merge-base", "rev-parse", "rev-list", "grep", "shortlog", "describe",
]);
const GREP_LONG = /^--(?:line-number|recursive|ignore-case|files-with-matches|files-without-match|extended-regexp|fixed-strings|word-regexp|count|invert-match|no-filename|with-filename|quiet|only-matching|line-regexp|untracked|cached|heading|break|full-name|no-color|color=never|(?:include|exclude|exclude-dir|max-count|context|before-context|after-context)=.+)$/;
const GREP_SHORT = /^-[nrRliLEFwcvhHIsqoxzPABCme0-9]+$/;
const SCRIPT = /^(?:type-?check|lint|test|check|verify|layer-?check)(?::[\w-]+)*$/;
const WRITING_SCRIPT = /[:-](?:fix|write|update|watch|ui|u)(?=[:-]|$)/;
const isCheck = (name = "") => SCRIPT.test(name) && !WRITING_SCRIPT.test(name);

// Flags are allowlisted per tool, because one unknown flag is enough to run inline code or write a file
// (--import=data:…, -exec, --outputFile). "flags" match a whole argument; "values" are flags with a value,
// given as --flag=value or as the next argument, and the value has to match.
const ANY = /^[^-]/;
const NUMBER = /^\d+[smh%]?$/;
const LOCAL = /^(?!\/)(?!(?:.*\/)?\.\.(?:\/|$))[\w@.\/-]+$/;
const JS_FLAGS = "--(?:verbose|silent|quiet|bail|ci|runInBand|passWithNoTests|no-color|color|no-coverage|coverage=false|run|noEmit|pretty|test-only|no-warn-ignored)";
const JS_VALUES = {
  "-t": ANY, "--testNamePattern": ANY, "--test-name-pattern": ANY, "--testPathPattern": ANY, "--testPathPatterns": ANY,
  "--maxWorkers": NUMBER, "--max-warnings": NUMBER, "--test-timeout": NUMBER, "--test-concurrency": NUMBER,
  "--reporter": /^(?:default|verbose|dot|basic|tap|json|junit)$/, "--test-reporter": /^(?:spec|tap|dot)$/,
};
const TOOLS = {
  tsc: { flags: /^--(?:noEmit|pretty|strict|skipLibCheck|listFiles|showConfig|noErrorTruncation|traceResolution)$/, values: { "-p": LOCAL, "--project": LOCAL } },
  vitest: { flags: new RegExp(`^${JS_FLAGS}$`), values: { ...JS_VALUES, "--project": ANY, "--config": LOCAL } },
  jest: { flags: new RegExp(`^(?:-i|${JS_FLAGS})$`), values: { ...JS_VALUES, "--config": LOCAL, "-c": LOCAL } },
  eslint: { flags: new RegExp(`^${JS_FLAGS}$`), values: { "--max-warnings": NUMBER, "--ext": ANY, "--config": LOCAL, "-c": LOCAL, "--format": /^(?:stylish|json)$/, "-f": /^(?:stylish|json)$/ } },
  depcruise: { flags: /^--(?:no-config|validate|progress=none)$/, values: { "--config": LOCAL, "--output-type": /^(?:err|err-long|text|json)$/, "-T": /^(?:err|err-long|text|json)$/, "--include-only": ANY } },
  // What a package script does with its arguments is unknown, so only flags that are harmless everywhere.
  script: { flags: new RegExp(`^(?:--|-s|--if-present|--workspaces|${JS_FLAGS})$`), values: { ...JS_VALUES, "-w": LOCAL, "--workspace": LOCAL } },
  "node --test": { flags: /^--(?:test|test-only|experimental-strip-types|experimental-test-coverage|no-warnings)$/, values: { ...JS_VALUES, "--import": /^tsx(?:\/esm)?$/ } },
  "go test": { flags: /^-(?:v|race|short|cover|json|failfast|count=\d+)$/, values: { "-run": ANY, "-timeout": NUMBER, "-tags": ANY } },
  "go vet": { flags: /^-json$/, values: {} },
  cargo: { flags: /^(?:--|-q|-v|--(?:workspace|all-targets|all-features|no-default-features|lib|bins|tests|release|locked|offline|nocapture))$/, values: { "-p": ANY, "--package": ANY, "--features": ANY, "--test": ANY, "--test-threads": NUMBER, "-D": ANY } },
  "dotnet test": { flags: /^--(?:no-build|no-restore|nologo)$/, values: { "--filter": ANY, "-v": ANY, "--verbosity": ANY, "-c": ANY, "--configuration": ANY, "-f": ANY, "--framework": ANY } },
  pytest: { flags: /^(?:-[qvxs]+|-r[a-zA-Z]+|--(?:lf|ff|no-header|no-summary))$/, values: { "-k": ANY, "-m": ANY, "--tb": ANY, "--maxfail": NUMBER } },
  "ruff check": { flags: /^--(?:no-fix|no-cache|statistics|diff|quiet)$/, values: { "--select": ANY, "--ignore": ANY, "--output-format": ANY } },
  mypy: { flags: /^--(?:strict|no-incremental|show-error-codes|ignore-missing-imports|pretty)$/, values: { "-p": ANY, "-m": ANY, "--config-file": LOCAL } },
};

/** Checks arguments against a tool's allowlist. Response files and MSBuild switches are not plain paths. */
function flagReason(name, args) {
  const { flags, values } = TOOLS[name];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith("-")) {
      if (a.startsWith("@") && !a.includes("/")) return `${name}: response file "${a}" is not allowed`;
      if (/^\/\w+:/.test(a)) return `${name}: "${a}" is not allowed`;
      continue;
    }
    if (flags.test(a)) continue;
    const eq = a.indexOf("=");
    const flag = eq < 0 ? a : a.slice(0, eq);
    const value = eq < 0 ? args[++i] : a.slice(eq + 1);
    if (!Object.hasOwn(values, flag) || !values[flag].test(value ?? "")) return `${name}: flag "${a}" is not on the read-only allowlist`;
  }
  return null;
}

// git accepts unambiguous abbreviations (--outp=x), so prefixes of a dangerous option count too.
const GIT_DANGEROUS = ["--output", "--ext-diff", "--textconv", "--open-files-in-pager"];
const gitFlag = (args) =>
  args.find((a) => {
    const name = a.split("=")[0];
    return name.length > 2 && name !== "--text" && GIT_DANGEROUS.some((d) => d.startsWith(name));
  });

function grepReason(args) {
  for (const a of args) {
    if (a === "--") return null;
    if (a.startsWith("--") ? !GREP_LONG.test(a) : a.startsWith("-") && a.length > 1 && !GREP_SHORT.test(a))
      return `grep flag "${a}" is not allowed`;
  }
  return null;
}

/** Checks and test runners, addressed directly or through npx / pnpm exec / yarn. */
function toolReason(argv) {
  const [tool, ...args] = argv;
  if (!["tsc", "vitest", "jest", "eslint", "depcruise"].includes(tool)) return `"${tool}" is not on the allowlist`;
  if (tool === "tsc" && (!args.includes("--noEmit") || args.includes("false"))) return "tsc needs a plain --noEmit";
  if (tool === "vitest" && args[0] !== "run") return "use `vitest run` (no watch mode)";
  return flagReason(tool, args);
}

const GH_READ = new Set(["pr", "issue", "repo", "release", "run", "workflow", "label", "ruleset"]);
const GH_API = { flags: /^(?:-i|--include|--paginate|--slurp)$/, values: { "-q": /./, "--jq": /./, "-H": /^accept:/i, "--header": /^accept:/i, "--cache": NUMBER } };
TOOLS["gh api"] = GH_API;

function ghReason(argv) {
  const [, noun, verb] = argv;
  if (argv.some((a) => a.startsWith("--web") || a.startsWith("--watch") || /^-[a-zA-Z]*w/.test(a))) return "gh may not open a browser or watch";
  if (noun === "api") return flagReason("gh api", argv.slice(2));
  if (noun === "search") return null;
  return GH_READ.has(noun) && ["view", "list", "diff", "checks", "status"].includes(verb) ? null : "only read-only gh commands are allowed";
}

/** Returns null when one command (literal words) only reads or runs checks, else a reason. */
export function commandReason(argv, { research = false, dir = process.cwd(), root = dir } = {}) {
  const [cmd, a1, a2] = argv;
  const args = argv.slice(1);
  switch (cmd) {
    case "ls": case "cat": case "wc": case "head": case "pwd": case "echo": case "true": case "cut": case "basename": case "dirname":
      return null;
    case "tail":
      return args.some((a) => /^-[^-]*[fF]/.test(a) || a.startsWith("--follow")) ? "tail -f never ends" : null;
    case "sort":
      return args.every((a) => !a.startsWith("-") || /^-[nrukthVfb0-9,.]+$/.test(a)) ? null : "only plain sort flags";
    case "uniq":
      return args.every((a) => /^-[cdui]+$/.test(a)) ? null : "uniq may only filter its input";
    case "sed":
      return a1 === "-n" && /^\d+(?:,\d+)?p$/.test(a2 ?? "") && argv.slice(3).every((a) => !a.startsWith("-"))
        ? null
        : "only `sed -n '<from>,<to>p' <file>`";
    case "find":
      return args.some((a) => /^-(?:exec|execdir|ok|okdir|delete|fprint|fprintf|fprint0|fls)$/.test(a)) ? "find may only list files" : null;
    case "grep":
      return grepReason(args);
    case "docker":
      return argv.length === 2 && a1 === "info" ? null : "only `docker info`";
    case "diff":
      return args.some((a) => a.startsWith("--to-file") || a.startsWith("--output")) ? "diff may only compare" : null;
    case "gh":
      return research ? ghReason(argv) : "gh is reserved for the researcher";
  }
  if (cmd === "git") {
    let rest = args;
    while (rest[0] === "--no-pager" || rest[0] === "-C") {
      if (rest[0] === "-C" && (!rest[1] || rest[1].startsWith("~") || !inside(resolve(root), resolve(dir, rest[1])))) return "git -C must stay inside the project";
      rest = rest.slice(rest[0] === "-C" ? 2 : 1);
    }
    const [sub, ...flags] = rest;
    if (sub === "grep") return grepReason(flags);
    if (sub === "branch") return flags.every((a) => ["--show-current", "--list", "-a", "-r", "-v"].includes(a)) ? null : "git branch may only list";
    if (!GIT_READ.has(sub)) return `git ${sub ?? ""} is not a read-only subcommand`;
    const bad = gitFlag(flags);
    return bad ? `git flag "${bad}" can write files or run programs` : null;
  }
  if (["npm", "pnpm", "yarn", "bun"].includes(cmd)) {
    if (isCheck(a1)) return flagReason("script", args.slice(1));
    if (a1 === "run" && isCheck(a2)) return flagReason("script", args.slice(2));
    if (["exec", "x"].includes(a1)) return toolReason(argv.slice(2).filter((a) => a !== "--"));
    return `${cmd} ${args.join(" ")} is not a check (allowed scripts: typecheck, lint, test, check, verify, layercheck)`;
  }
  if (cmd === "npx") return toolReason(args.filter((a) => a !== "--no-install"));
  if (cmd === "node") return a1 === "--test" ? flagReason("node --test", args) : "node may only run `node --test …`";
  if (cmd === "go") return ["test", "vet"].includes(a1) ? flagReason(`go ${a1}`, args.slice(1)) : "only go test | vet";
  if (cmd === "cargo") return ["test", "check", "clippy"].includes(a1) ? flagReason("cargo", args.slice(1)) : "only cargo test | check | clippy";
  if (cmd === "dotnet") return a1 === "test" ? flagReason("dotnet test", args.slice(1)) : "only dotnet test";
  if (cmd === "make") return args.length === 1 && isCheck(a1) ? null : "only make test | lint | check";
  if (cmd === "ruff") return a1 === "check" ? flagReason("ruff check", args.slice(1)) : "only ruff check";
  if (cmd === "pytest" || cmd === "mypy") return flagReason(cmd, args);
  return toolReason(argv);
}

const inside = (root, target) => {
  const rel = relative(root, target);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};

/** Returns null when the whole Bash command is allowed for the profile, else a reason. */
export function bashReason(command, { profile = "read", cwd = process.cwd(), root = cwd } = {}) {
  if (typeof command !== "string" || !command.trim()) return "empty command";
  const { segments, error } = parse(command);
  if (error) return error;
  let dir = resolve(cwd);
  for (const argv of segments) {
    if (argv[0] === "cd") {
      if (argv.length !== 2 || /^[~-]/.test(argv[1])) return "cd needs one directory inside the project";
      dir = resolve(dir, argv[1]);
      if (!inside(resolve(root), dir)) return "cd must stay inside the project";
      continue;
    }
    const reason = commandReason(argv, { research: profile === "research", dir, root });
    if (reason) return reason;
  }
  return null;
}

/** spec-creator writes Markdown specs only: never plans, READMEs or agent instructions. */
export function writeReason(filePath, { write, cwd = process.cwd(), root = cwd }) {
  if (write !== "spec") return "this agent never writes files";
  if (typeof filePath !== "string" || !filePath) return "no file_path";
  const abs = resolve(cwd, filePath);
  const name = basename(abs);
  if (!inside(resolve(root), abs)) return `${filePath} is outside the project`;
  if (relative(resolve(root), abs).split(/[\\/]/).some((part) => part.startsWith("."))) return "dot folders hold configuration, not specs";
  if (!name.endsWith(".md")) return "a spec is a Markdown file";
  if (name.endsWith(".plan.md")) return "plans belong to implementation-planner";
  if (/^(?:README|AGENTS|CLAUDE|CLAUDE\.local|GEMINI|SKILL|CHANGELOG|CONTRIBUTING)\.md$/i.test(name)) return `${name} is not a spec`;
  return null;
}

/** Decision for one hook payload: null = allow, string = reason to block. */
export function decide(input, plugin, projectDir) {
  const type = input?.agent_type;
  const rules = Object.hasOwn(AGENTS, type ?? "") ? AGENTS[type] : null;
  if (!rules || !type.startsWith(`${plugin}:`)) return null;
  const cwd = input.cwd || projectDir || process.cwd();
  const root = projectDir || cwd;
  const tool = input.tool_name;
  const args = input.tool_input ?? {};
  if (tool === "Bash") {
    const reason = bashReason(args.command, { profile: rules.bash, cwd, root });
    return reason && `${reason}. Allowed: read-only git, grep, ls, cat, head, tail, find, sed -n, and the project's typecheck / lint / test commands, joined by && || | or ;.`;
  }
  if (tool === "Agent" || tool === "Task")
    return rules.agents.includes(args.subagent_type) ? null : `this agent may spawn only: ${rules.agents.join(", ") || "nothing"}`;
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(tool))
    return writeReason(args.file_path ?? args.notebook_path, { write: rules.write, cwd, root });
  return null;
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    process.exit(0); // not a payload we understand: it can't be attributed to one of our agents
  }
  let reason;
  try {
    reason = decide(input, process.argv[2], process.env.CLAUDE_PROJECT_DIR);
  } catch (e) {
    reason = `guard error: ${e.message}`;
  }
  if (!reason) process.exit(0);
  process.stderr.write(`guard(${input.agent_type}): blocked: ${reason} A block is final: report what you could not do instead of working around it.\n`);
  process.exit(2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
