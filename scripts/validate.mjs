#!/usr/bin/env node
// Structural linter for the marketplace: what `claude plugin validate` doesn't check.
// Usage: node scripts/validate.mjs [root]      Exit 1 when anything is wrong.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, SEMVER, readJson, releaseOrder } from "./lib/repo.mjs";

const SKIP = new Set([".git", "node_modules", "dist", ".runs", "results", "catalog"]);
const TEXT = /\.(?:md|mjs|cjs|js|ts|tsx|json|ya?ml|css|html|sh|py|txt|svg)$/;
const REQUIRED = ["README.md", "CHANGELOG.md", "COMPATIBILITY.md"];

export function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (SKIP.has(e.name) && e.isDirectory()) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : [path];
  });
}

export function validate(root = ROOT) {
  const errors = [];
  const at = (file, message, line) => errors.push(`${relative(root, file)}${line ? `:${line}` : ""}: ${message}`);
  const catalogPath = join(root, ".claude-plugin/marketplace.json");
  const catalog = readJson(catalogPath);
  const names = catalog.plugins.map((p) => p.name);
  const manifests = [];

  for (const dir of readdirSync(join(root, "plugins"))) if (statSync(join(root, "plugins", dir)).isDirectory() && !names.includes(dir)) at(catalogPath, `plugins/${dir} is not listed in the catalog`);

  for (const entry of catalog.plugins) {
    const dir = join(root, "plugins", entry.name);
    const manifestPath = join(dir, ".claude-plugin/plugin.json");
    if (entry.source !== `./plugins/${entry.name}`) at(catalogPath, `${entry.name}: source must be ./plugins/${entry.name}`);
    if (entry.version) at(catalogPath, `${entry.name}: version belongs in plugin.json only`);
    if (!existsSync(manifestPath)) {
      at(manifestPath, "missing");
      continue;
    }
    const manifest = readJson(manifestPath);
    manifests.push(manifest);
    if (manifest.name !== entry.name) at(manifestPath, `name "${manifest.name}" differs from the catalog entry "${entry.name}"`);
    if (!SEMVER.test(manifest.version ?? "")) at(manifestPath, `version "${manifest.version}" is not X.Y.Z`);
    for (const file of REQUIRED) if (!existsSync(join(dir, file))) at(join(dir, file), "missing");
    const changelog = join(dir, "CHANGELOG.md");
    if (existsSync(changelog) && !readFileSync(changelog, "utf8").includes(`## ${manifest.version} `)) at(changelog, `no "## ${manifest.version} <date>" entry`);
    for (const d of manifest.dependencies ?? []) {
      if (typeof d === "string" || !d.version) at(manifestPath, `dependency ${d.name ?? d} needs a version range`);
      if (!names.includes(d.name ?? d)) at(manifestPath, `dependency ${d.name ?? d} is not in this marketplace`);
    }
  }
  try {
    releaseOrder(manifests);
  } catch (e) {
    at(catalogPath, e.message);
  }

  // Everything addressable as <plugin>:<component>.
  const components = new Set();
  for (const name of names) {
    const dir = join(root, "plugins", name);
    for (const kind of ["skills", "agents"]) {
      if (!existsSync(join(dir, kind))) continue;
      for (const item of readdirSync(join(dir, kind)).filter((f) => !f.startsWith("."))) {
        const id = item.replace(/\.md$/, "");
        const file = kind === "skills" ? join(dir, kind, item, "SKILL.md") : join(dir, kind, item);
        if (!existsSync(file)) {
          at(file, "missing");
          continue;
        }
        const declared = readFileSync(file, "utf8").match(/^---\n[\s\S]*?^name:\s*["']?([\w-]+)/m)?.[1];
        if (declared !== id) at(file, `frontmatter name "${declared}" must be "${id}"`);
        components.add(`${name}:${id}`);
      }
    }
  }

  const reference = new RegExp(`(?<![\\w/@.-])(${names.join("|")}):([a-z][a-z0-9-]+)`, "g");
  for (const manifest of manifests) {
    const allowed = new Set([manifest.name, ...(manifest.dependencies ?? []).map((d) => d.name)]);
    const dir = join(root, "plugins", manifest.name);
    for (const file of walk(dir).filter((f) => TEXT.test(f))) {
      const isNotice = file.endsWith("NOTICE.md");
      const isGuard = file.endsWith("hooks/guard.mjs"); // names every guarded agent on purpose
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((text, i) => {
        const where = (message) => at(file, message, i + 1);
        if (/\/(?:Users|home)\/[a-z]/.test(text)) where("absolute user path");
        if (!isNotice && /dev-?digest(?!-ai-marketplace)|reviewer-core/i.test(text)) where("mentions the project the content came from");
        if (/\.claude\/(?:skills|agents)\//.test(text)) where("hardcoded .claude path: use ${CLAUDE_SKILL_DIR} or ${CLAUDE_PLUGIN_ROOT}");
        for (const [ref, plugin] of text.matchAll(reference)) {
          if (!components.has(ref)) where(`unknown component ${ref}`);
          else if (!allowed.has(plugin) && !isGuard && !file.endsWith("README.md")) where(`${ref} is used but ${plugin} is not a dependency of ${manifest.name}`);
        }
        if (file.endsWith(".md"))
          for (const [, link] of text.matchAll(/\]\((?!https?:|#|mailto:)([^)\s#]+)/g)) {
            const target = resolve(dirname(file), decodeURI(link));
            if (relative(dir, target).startsWith("..")) where(`link leaves the plugin: ${link}`);
          }
      });
    }
  }

  const guards = names.map((n) => join(root, "plugins", n, "hooks/guard.mjs")).filter(existsSync);
  for (const g of guards.slice(1)) if (readFileSync(g, "utf8") !== readFileSync(guards[0], "utf8")) at(g, `differs from ${relative(root, guards[0])}: copy the edited file to every plugin`);

  for (const file of walk(root).filter((f) => TEXT.test(f)))
    readFileSync(file, "utf8").split("\n").forEach((text, i) => /\p{Script=Cyrillic}/u.test(text) && at(file, "non-English text", i + 1));
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const errors = validate(process.argv[2] ? resolve(process.argv[2]) : ROOT);
  for (const e of errors) console.error(e);
  console.log(errors.length ? `${errors.length} problem(s)` : "marketplace structure ok");
  process.exit(errors.length ? 1 : 0);
}
