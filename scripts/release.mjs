#!/usr/bin/env node
// Release helper. Two steps, because a tag must point at a merged commit.
//
//   node scripts/release.mjs prepare <plugin> <X.Y.Z>   on a branch: bump plugin.json, check the changelog
//   node scripts/release.mjs tag [--push]               on an up-to-date main: tag every version that has no
//                                                       tag yet, dependencies first
// Tags are `<plugin>--v<version>`: Claude Code resolves dependency ranges against that exact format.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validate } from "./validate.mjs";
import { ROOT, SEMVER, die, git, manifestOf, marketplace, releaseOrder, remoteTag } from "./lib/repo.mjs";

const [step, ...args] = process.argv.slice(2);
const newer = (a, b) => a.split(".").map(Number).reduce((r, n, i) => r || n - Number(b.split(".")[i]), 0) > 0;
const checkStructure = () => {
  const errors = validate();
  if (errors.length) die(`validation failed:\n${errors.join("\n")}`);
};

if (step === "prepare") {
  const [plugin, version] = args;
  if (!plugin || !SEMVER.test(version ?? "")) die("usage: release.mjs prepare <plugin> <X.Y.Z>");
  const path = join(ROOT, "plugins", plugin, ".claude-plugin/plugin.json");
  const manifest = manifestOf(plugin);
  if (!newer(version, manifest.version)) die(`${version} is not newer than ${manifest.version}`);
  if (!readFileSync(join(ROOT, "plugins", plugin, "CHANGELOG.md"), "utf8").includes(`## ${version} `)) die(`add a "## ${version} <date>" entry to plugins/${plugin}/CHANGELOG.md first`);
  writeFileSync(path, `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
  checkStructure();
  execFileSync("claude", ["plugin", "validate", join("plugins", plugin), "--strict"], { cwd: ROOT, stdio: "inherit" });
  console.log(`${plugin}: ${manifest.version} -> ${version}. Run the evals, commit, open a pull request, then tag after the merge.`);
} else if (step === "tag") {
  const push = args.includes("--push");
  if (git("status", "--porcelain")) die("the working tree is not clean");
  git("fetch", "--quiet", "--tags", "origin", "main");
  if (git("rev-parse", "HEAD") !== git("rev-parse", "origin/main")) die("check out the current origin/main first");
  checkStructure();
  const tags = new Set(git("tag", "--list").split("\n"));
  for (const name of releaseOrder(marketplace().plugins.map((p) => manifestOf(p.name)))) {
    const tag = `${name}--v${manifestOf(name).version}`;
    const published = remoteTag(tag);
    if (tags.has(tag)) {
      if (published) console.log(`${tag}: already released`);
      else if (!push) console.log(`${tag}: only local; add --push to publish`);
      else {
        // An earlier push failed or was skipped.
        git("push", "--quiet", "origin", `refs/tags/${tag}`);
        console.log(`${tag}: pushed the existing local tag`);
      }
      continue;
    }
    execFileSync("claude", ["plugin", "tag", join("plugins", name), "-m", `${name} %s`, ...(push ? ["--push"] : [])], { cwd: ROOT, stdio: "inherit" });
  }
} else die("usage: release.mjs prepare <plugin> <X.Y.Z> | tag [--push]");
