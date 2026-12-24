// Shared helpers for the marketplace scripts. Node built-ins only.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
export const REPO = "andy-dendy-repo/dev-digest-ai-marketplace";
export const STABLE_NAME = "dev-digest-ai-marketplace-stable";
export const SEMVER = /^\d+\.\d+\.\d+$/;
export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const manifestOf = (plugin, root = ROOT) => readJson(join(root, "plugins", plugin, ".claude-plugin/plugin.json"));
export const marketplace = (root = ROOT) => readJson(join(root, ".claude-plugin/marketplace.json"));
export const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
/** Commit of a tag on origin, or null. Reads the remote, because a local tag may never have been pushed. */
export const remoteTag = (tag) => {
  const lines = git("ls-remote", "origin", `refs/tags/${tag}`, `refs/tags/${tag}^{}`).split("\n").filter(Boolean);
  return (lines.find((l) => l.endsWith("^{}")) ?? lines[0])?.split("\t")[0] ?? null;
};
export const die = (message) => {
  console.error(`error: ${message}`);
  process.exit(1);
};

/** Plugins ordered so that every dependency comes before the plugins that need it. */
export function releaseOrder(manifests) {
  const byName = new Map(manifests.map((m) => [m.name, m]));
  const done = [];
  const visit = (name, path) => {
    if (done.includes(name)) return;
    if (path.includes(name)) throw new Error(`dependency cycle: ${[...path, name].join(" -> ")}`);
    for (const d of byName.get(name)?.dependencies ?? []) {
      const dep = typeof d === "string" ? d : d.name;
      if (byName.has(dep)) visit(dep, [...path, name]);
    }
    done.push(name);
  };
  for (const m of manifests) visit(m.name, []);
  return done;
}

/** One entry of the stable catalog: the exact bytes of a released tag. */
export const pin = (entry, version, sha) => ({
  ...entry,
  source: { source: "git-subdir", url: `https://github.com/${REPO}.git`, path: `plugins/${entry.name}`, ref: `${entry.name}--v${version}`, sha },
});
export const pinnedVersion = (entry) => entry.source?.ref?.split("--v").at(-1);
