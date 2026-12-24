#!/usr/bin/env node
// Builds the static catalog the site reads: index.json plus one markdown file per entry.
// Source of truth is the repository itself; nothing here invents data. Built-ins only.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_MARKETPLACE = 'dev-digest-ai-marketplace';
export const DEFAULT_REPO = 'andy-dendy-repo/dev-digest-ai-marketplace';
export const KINDS = ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp'];

const MARKETPLACE_FILE = '.claude-plugin/marketplace.json';
const STABLE_BRANCH = 'stable';
const DEFAULT_BRANCH = 'main';
const MAX_BODY_TEXT = 20_000;

// ---------------------------------------------------------------- frontmatter

/** Splits `---` frontmatter from the markdown body. `data` is null when there is none. */
export function parseFrontmatter(source) {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = /^---[ \t]*\n([\s\S]*?\n)??---[ \t]*(?:\n|$)/.exec(text);
  if (!match) return { data: null, body: text };
  return { data: parseYaml(match[1] ?? ''), body: text.slice(match[0].length).replace(/^\n+/, '') };
}

/**
 * Parses the YAML subset used in Claude Code frontmatter: nested maps and lists, quoted and plain
 * (also multi-line) scalars, `|` and `>` blocks, inline lists. Numbers stay strings so versions such
 * as 1.10 survive. Lines it cannot place are skipped rather than failing the whole build.
 */
export function parseYaml(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let pos = 0;

  const indentOf = (line) => line.length - line.trimStart().length;
  const isIgnorable = (line) => line.trim() === '' || line.trimStart().startsWith('#');
  const skipIgnorable = () => {
    while (pos < lines.length && isIgnorable(lines[pos])) pos += 1;
  };

  function parseNode(minIndent) {
    skipIgnorable();
    if (pos >= lines.length || indentOf(lines[pos]) < minIndent) return null;
    const indent = indentOf(lines[pos]);
    return isListItem(lines[pos]) ? parseList(indent) : parseMap(indent);
  }

  function parseList(indent) {
    const items = [];
    for (skipIgnorable(); pos < lines.length; skipIgnorable()) {
      const line = lines[pos];
      if (indentOf(line) !== indent || !isListItem(line)) break;
      const rest = line.slice(indent + 1);
      if (rest.trim() === '') {
        pos += 1;
        items.push(parseNode(indent + 1));
      } else if (splitKey(rest.trimStart())) {
        // `- key: value` opens a map; blank out the dash so the map parser sees aligned keys.
        lines[pos] = `${' '.repeat(indent + 1)}${rest}`;
        items.push(parseMap(indentOf(lines[pos])));
      } else {
        pos += 1;
        items.push(parseValue(rest.trim(), indent));
      }
    }
    return items;
  }

  function parseMap(indent) {
    const map = {};
    for (skipIgnorable(); pos < lines.length; skipIgnorable()) {
      const line = lines[pos];
      const lineIndent = indentOf(line);
      if (lineIndent < indent || (lineIndent === indent && isListItem(line))) break;
      const pair = lineIndent === indent ? splitKey(line.trim()) : null;
      pos += 1;
      if (!pair) continue;
      const [key, rest] = pair;
      if (rest !== '' && !rest.startsWith('#')) {
        setKey(map, key, parseValue(rest, indent));
        continue;
      }
      skipIgnorable();
      // YAML allows a list value to sit at the same indent as its key.
      const sameIndentList = pos < lines.length && indentOf(lines[pos]) === indent && isListItem(lines[pos]);
      setKey(map, key, sameIndentList ? parseList(indent) : parseNode(indent + 1));
    }
    return map;
  }

  function parseValue(first, parentIndent) {
    const block = /^([|>])([+-]?\d?|\d[+-]?)[ \t]*(?:#.*)?$/.exec(first);
    if (block) return readBlock(block[1], block[2], parentIndent);

    const quote = first[0];
    if (quote === '"' || quote === "'") {
      let text = first;
      while (closingQuote(text, quote) === -1 && pos < lines.length) text += ` ${lines[pos++].trim()}`;
      const end = closingQuote(text, quote);
      return unquote(text.slice(1, end === -1 ? undefined : end), quote);
    }
    if (quote === '[') {
      let text = first;
      while (!text.includes(']') && pos < lines.length) text += ` ${lines[pos++].trim()}`;
      return splitTopLevel(text.slice(1, text.lastIndexOf(']') === -1 ? undefined : text.lastIndexOf(']'))).map(
        (item) => (/^["']/.test(item) ? unquote(item.slice(1, -1), item[0]) : plainScalar(item)),
      );
    }

    // Plain scalars may continue on more-indented lines.
    let text = stripComment(first);
    while (pos < lines.length && lines[pos].trim() !== '' && indentOf(lines[pos]) > parentIndent) {
      text += ` ${stripComment(lines[pos++].trim())}`;
    }
    return plainScalar(text);
  }

  function readBlock(style, modifiers, parentIndent) {
    const collected = [];
    let blockIndent = null;
    while (pos < lines.length) {
      const line = lines[pos];
      if (line.trim() !== '') {
        if (indentOf(line) <= parentIndent) break;
        blockIndent ??= indentOf(line);
      }
      collected.push(line);
      pos += 1;
    }
    const content = collected.map((line) => line.slice(blockIndent ?? 0));
    while (content.length > 0 && content.at(-1).trim() === '') content.pop();
    const text = style === '|' ? content.join('\n') : fold(content);
    return modifiers.includes('-') || text === '' ? text : `${text}\n`;
  }

  return parseNode(0) ?? {};
}

const isListItem = (line) => /^\s*-(\s|$)/.test(line);

function setKey(map, key, value) {
  Object.defineProperty(map, key, { value, enumerable: true, configurable: true, writable: true });
}

function splitKey(text) {
  const match = /^("[^"]*"|'[^']*'|[A-Za-z0-9_$][\w$./-]*)\s*:(?:\s+(.*))?$/.exec(text);
  if (!match) return null;
  return [match[1].replace(/^["']|["']$/g, ''), (match[2] ?? '').trim()];
}

/** Folded blocks join lines with spaces; blank lines and more-indented lines keep their breaks. */
function fold(lines) {
  let out = '';
  let previous = null;
  for (const line of lines) {
    const literal = /^\s/.test(line);
    if (previous === null) out = line;
    else if (line === '') out += '\n';
    else if (previous === '') out += line;
    else out += literal || /^\s/.test(previous) ? `\n${line}` : ` ${line}`;
    previous = line;
  }
  return out;
}

function closingQuote(text, quote) {
  for (let i = 1; i < text.length; i += 1) {
    if (quote === '"' && text[i] === '\\') i += 1;
    else if (text[i] === quote) {
      if (quote === "'" && text[i + 1] === "'") i += 1;
      else return i;
    }
  }
  return -1;
}

function unquote(text, quote) {
  if (quote === "'") return text.replaceAll("''", "'");
  const escapes = { n: '\n', t: '\t', r: '\r', 0: '\0' };
  return text.replace(/\\(?:u([0-9a-fA-F]{4})|(.))/g, (_, hex, char) =>
    hex ? String.fromCharCode(Number.parseInt(hex, 16)) : (escapes[char] ?? char),
  );
}

const stripComment = (text) => text.replace(/\s+#.*$/, '').trim();

function plainScalar(text) {
  if (text === 'true') return true;
  if (text === 'false') return false;
  if (text === '' || text === '~' || text === 'null') return null;
  return text;
}

/** Splits on commas that are not inside parentheses, brackets, braces or quotes. */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = '';
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = null;
    } else if ((char === '"' || char === "'") && current.trim() === '') quote = char;
    else if ('([{'.includes(char)) depth += 1;
    else if (')]}'.includes(char)) depth -= 1;
    if (char === ',' && depth === 0 && !quote) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Accepts a YAML list, `A, B(c, d)` or the space-separated `A B(c d)` form. */
export function toList(value) {
  if (Array.isArray(value)) return value.filter((item) => item !== null && typeof item !== 'object').map(String);
  if (typeof value !== 'string') return [];
  const byComma = splitTopLevel(value);
  return byComma.length === 1 ? (byComma[0].match(/[^\s(]+(?:\([^)]*\))?/g) ?? []) : byComma;
}

const toCommaList = (value) => (typeof value === 'string' ? splitTopLevel(value) : toList(value));

// ------------------------------------------------------------------- markdown

/** Reads `## 1.0.0 — 2026-12-24` sections. Other level-2 headings end a release and are skipped. */
export function parseChangelog(markdown) {
  const releases = [];
  let current = null;
  let fence = null;
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && !fence) fence = marker;
    else if (marker && marker.startsWith(fence)) fence = null;
    else if (!fence && /^##\s/.test(line)) {
      const heading = /^##\s+\[?v?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)\]?(?:\([^)]*\))?(?:.*?(\d{4}-\d{2}-\d{2}))?/.exec(line);
      current = heading ? { version: heading[1], date: heading[2] ?? null, lines: [] } : null;
      if (current) releases.push(current);
      continue;
    }
    current?.lines.push(line);
  }
  return releases.map(({ version, date, lines }) => ({ version, date, body: lines.join('\n').trim() }));
}

/** Plain text for the search index: markup removed, words and code kept. */
export function markdownToText(markdown) {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/^\s*(`{3,}|~{3,}).*$/gm, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[a-zA-Z][^>\n]*>/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/^[\s|:-]+$/gm, ' ')
    .replace(/[`*|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_BODY_TEXT);
}

const oneLine = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

// ------------------------------------------------------- dependencies, stable

/** Normalises plugin.json dependencies: strings (`name`, `name@range`) or {name, version}. */
export function parseDependencies(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === 'string') {
      const [name, range] = item.split('@');
      return name ? [{ name, range: range || null }] : [];
    }
    return typeof item?.name === 'string' ? [{ name: item.name, range: item.version ?? null }] : [];
  });
}

/** `spec-tools--v1.2.0` → `1.2.0`; null when the ref does not follow the release tag format. */
export function versionFromRef(ref, pluginName) {
  const match = /^(.+)--v(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)$/.exec(typeof ref === 'string' ? ref : '');
  return match && (!pluginName || match[1] === pluginName) ? match[2] : null;
}

/** Turns the stable marketplace manifest into {name, versions: {plugin: version}}. */
export function parseStable(manifest) {
  if (typeof manifest?.name !== 'string' || !Array.isArray(manifest.plugins)) return null;
  const versions = Object.create(null);
  for (const plugin of manifest.plugins) {
    const version = versionFromRef(plugin?.source?.ref, plugin?.name);
    if (version) versions[plugin.name] = version;
  }
  return { name: manifest.name, versions };
}

function git(root, args) {
  try {
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

function readStable(root, warn) {
  const text =
    git(root, ['show', `origin/${STABLE_BRANCH}:${MARKETPLACE_FILE}`]) ??
    git(root, ['show', `${STABLE_BRANCH}:${MARKETPLACE_FILE}`]);
  if (text === null) {
    warn(`no ${STABLE_BRANCH} branch with ${MARKETPLACE_FILE}; the stable channel is omitted`);
    return null;
  }
  try {
    const stable = parseStable(JSON.parse(text));
    if (!stable) warn('the stable marketplace manifest has no name or plugins; the stable channel is omitted');
    return stable;
  } catch (error) {
    warn(`the stable marketplace manifest is not valid JSON (${error.message}); the stable channel is omitted`);
    return null;
  }
}

// -------------------------------------------------------------------- catalog

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Builds the catalog in memory.
 * @returns {{index: object, bodies: Map<string, string>, warnings: string[]}}
 */
export function buildCatalog({ root, now = new Date() }) {
  const warnings = [];
  const bodies = new Map();
  const warn = (message) => warnings.push(message);

  const readText = (relative) => {
    const file = path.join(root, relative);
    return existsSync(file) && statSync(file).isFile() ? readFileSync(file, 'utf8') : null;
  };
  const readJson = (relative) => {
    const text = readText(relative);
    if (text === null) return null;
    try {
      return JSON.parse(text);
    } catch (error) {
      warn(`${relative}: not valid JSON (${error.message})`);
      return null;
    }
  };
  const list = (relative) => {
    const dir = path.join(root, relative);
    return existsSync(dir) && statSync(dir).isDirectory() ? readdirSync(dir).sort() : [];
  };

  const manifest = readJson(MARKETPLACE_FILE);
  if (!manifest) warn(`${MARKETPLACE_FILE} is missing or unreadable; the catalog is empty`);
  const marketplace = typeof manifest?.name === 'string' ? manifest.name : DEFAULT_MARKETPLACE;
  const repo = DEFAULT_REPO;
  const github = (type, relative) => `https://github.com/${repo}/${type}/${DEFAULT_BRANCH}/${encodeURI(relative)}`;
  const stable = readStable(root, warn);

  const addBody = (name, markdown) => {
    if (!markdown?.trim()) return null;
    const bodyPath = `bodies/${name}.md`;
    bodies.set(bodyPath, markdown);
    return bodyPath;
  };

  const entries = [];
  const seen = new Set();
  for (const listed of Array.isArray(manifest?.plugins) ? manifest.plugins : []) {
    if (typeof listed?.name !== 'string' || !/^[A-Za-z0-9][\w.-]*$/.test(listed.name)) {
      warn(`${MARKETPLACE_FILE}: skipped a plugin without a valid name`);
      continue;
    }
    if (seen.has(listed.name)) {
      warn(`${MARKETPLACE_FILE}: skipped the duplicate plugin ${listed.name}`);
      continue;
    }
    const dir = localSource(listed.source, manifest.metadata?.pluginRoot);
    if (dir === null || !existsSync(path.join(root, dir))) {
      warn(`${listed.name}: source directory not found; the plugin is skipped`);
      continue;
    }
    seen.add(listed.name);
    entries.push(...buildPlugin(listed, dir));
  }

  function buildPlugin(listed, dir) {
    const plugin = listed.name;
    const meta = readJson(`${dir}/.claude-plugin/plugin.json`) ?? {};
    if (!existsSync(path.join(root, dir, '.claude-plugin/plugin.json'))) {
      warn(`${plugin}: .claude-plugin/plugin.json is missing`);
    }
    const version = meta.version ?? listed.version ?? null;
    if (!version) warn(`${plugin}: no version declared`);
    const artifact = (kind, name, fields) => ({
      id: `${kind}:${plugin}/${name}`,
      kind,
      name,
      displayName: name,
      description: '',
      plugin,
      keywords: [],
      bodyText: '',
      bodyPath: null,
      version,
      ...fields,
    });

    const artifacts = [
      ...readSkills(plugin, dir, artifact),
      ...readMarkdownArtifacts('agent', plugin, dir, artifact),
      ...readMarkdownArtifacts('command', plugin, dir, artifact),
      ...readHooks(plugin, dir, meta, artifact),
      ...readMcp(plugin, dir, meta, artifact),
    ];

    const readme = readText(`${dir}/README.md`);
    if (readme === null) warn(`${plugin}: README.md is missing`);
    const changelogText = readText(`${dir}/CHANGELOG.md`);
    if (changelogText === null) warn(`${plugin}: CHANGELOG.md is missing`);
    const changelog = parseChangelog(changelogText ?? '');
    if (changelogText !== null && version && !changelog.some((release) => release.version === version)) {
      warn(`${plugin}: CHANGELOG.md has no entry for ${version}`);
    }
    const compatibility = readText(`${dir}/COMPATIBILITY.md`);
    const author = meta.author ?? listed.author;
    const stableVersion = stable?.versions[plugin] ?? null;

    const entry = {
      id: `plugin:${plugin}`,
      kind: 'plugin',
      name: plugin,
      displayName: oneLine(meta.displayName ?? listed.displayName) || plugin,
      description: oneLine(meta.description ?? listed.description),
      plugin,
      keywords: unique([...toCommaList(meta.keywords), ...toCommaList(listed.keywords ?? listed.tags)]),
      bodyText: markdownToText(readme ?? ''),
      bodyPath: addBody(plugin, readme),
      sourcePath: dir,
      githubUrl: github('tree', dir),
      version,
      author: (typeof author === 'string' ? author : author?.name) ?? null,
      stableVersion,
      installCommand: `/plugin install ${plugin}@${marketplace}`,
      stableInstallCommand: stableVersion ? `/plugin install ${plugin}@${stable.name}` : null,
      components: Object.fromEntries(
        KINDS.slice(1).map((kind) => [kind, artifacts.filter((item) => item.kind === kind).length]),
      ),
      dependencies: parseDependencies(meta.dependencies),
      changelog,
      compatibility: addBody(`${plugin}.compatibility`, compatibility),
    };
    return [entry, ...artifacts];
  }

  function readSkills(plugin, dir, artifact) {
    return list(`${dir}/skills`).flatMap((name) => {
      const folder = `${dir}/skills/${name}`;
      if (!statSync(path.join(root, folder)).isDirectory()) return [];
      const source = readText(`${folder}/SKILL.md`);
      if (source === null) {
        warn(`${folder}: SKILL.md is missing; the skill is skipped`);
        return [];
      }
      return [markdownEntry('skill', plugin, name, `${folder}/SKILL.md`, source, artifact)];
    });
  }

  function readMarkdownArtifacts(kind, plugin, dir, artifact) {
    return list(`${dir}/${kind}s`).flatMap((file) => {
      if (!file.endsWith('.md') || /^readme\.md$/i.test(file)) return [];
      const sourcePath = `${dir}/${kind}s/${file}`;
      const source = readText(sourcePath);
      return source === null ? [] : [markdownEntry(kind, plugin, file.slice(0, -3), sourcePath, source, artifact)];
    });
  }

  function markdownEntry(kind, plugin, name, sourcePath, source, artifact) {
    const { data, body } = parseFrontmatter(source);
    if (!data && kind !== 'command') warn(`${sourcePath}: no frontmatter`);
    const meta = data ?? {};
    const description = oneLine(meta.description);
    if (!description) warn(`${sourcePath}: no description`);
    const declared = oneLine(meta.name) || name;
    // Agents are addressed by their declared name, skills and commands by folder or file name.
    const callName = kind === 'agent' ? declared : name;
    const invocation = kind === 'agent' ? `@agent-${plugin}:${callName}` : `/${plugin}:${callName}`;
    return artifact(kind, name, {
      displayName: declared,
      description,
      keywords: unique([...toCommaList(meta.keywords), ...toCommaList(meta.tags), ...toCommaList(meta.metadata?.tags)]),
      bodyText: markdownToText(body),
      bodyPath: addBody(`${plugin}/${kind}-${name}`, body),
      sourcePath,
      githubUrl: github('blob', sourcePath),
      invocation: meta['user-invocable'] === false ? null : invocation,
      argumentHint: Array.isArray(meta['argument-hint'])
        ? `[${meta['argument-hint'].join(', ')}]`
        : oneLine(meta['argument-hint']) || null,
      manualOnly: meta['disable-model-invocation'] === true,
      model: oneLine(meta.model) || null,
      tools: toList(meta.tools ?? meta['allowed-tools']),
    });
  }

  /** plugin.json may point at a config file or carry the config inline. */
  function readConfig(dir, declared, fallback) {
    if (declared && typeof declared === 'object' && !Array.isArray(declared)) {
      return { config: declared, sourcePath: `${dir}/.claude-plugin/plugin.json` };
    }
    const relative = path.posix.normalize(`${dir}/${typeof declared === 'string' ? declared : fallback}`);
    if (!relative.startsWith(`${dir}/`)) return { config: null, sourcePath: relative };
    return { config: readJson(relative), sourcePath: relative };
  }

  function readHooks(plugin, dir, meta, artifact) {
    const { config, sourcePath } = readConfig(dir, meta.hooks, 'hooks/hooks.json');
    const events = config?.hooks ?? (config && !config.description ? config : {});
    const used = new Set();
    return Object.entries(events).flatMap(([event, groups]) =>
      (Array.isArray(groups) ? groups : []).map((group) => {
        const matcher = typeof group.matcher === 'string' && group.matcher ? group.matcher : null;
        const base = slug(event);
        let name = base;
        for (let n = 2; used.has(name); n += 1) name = `${base}-${n}`;
        used.add(name);
        return artifact('hook', name, {
          displayName: event,
          description: oneLine(config.description),
          bodyText: JSON.stringify(group),
          bodyPath: addBody(`${plugin}/hook-${name}`, jsonBody({ [event]: [group] })),
          sourcePath,
          githubUrl: github('blob', sourcePath),
          event,
          matcher,
        });
      }),
    );
  }

  function readMcp(plugin, dir, meta, artifact) {
    const { config, sourcePath } = readConfig(dir, meta.mcpServers, '.mcp.json');
    return Object.entries(config?.mcpServers ?? config ?? {}).flatMap(([name, server]) => {
      if (!server || typeof server !== 'object') return [];
      const safe = slug(name);
      return [
        artifact('mcp', safe, {
          displayName: name,
          description: oneLine(server.description),
          bodyText: [server.command, ...(server.args ?? []), server.url].filter(Boolean).join(' '),
          bodyPath: addBody(`${plugin}/mcp-${safe}`, jsonBody({ [name]: server })),
          sourcePath,
          githubUrl: github('blob', sourcePath),
          transport: server.type ?? (server.url ? 'http' : 'stdio'),
        }),
      ];
    });
  }

  const known = new Set(entries.filter((entry) => entry.kind === 'plugin').map((entry) => entry.name));
  for (const entry of entries) {
    for (const dependency of entry.dependencies ?? []) {
      if (!known.has(dependency.name)) warn(`${entry.name}: depends on ${dependency.name}, which is not in the marketplace`);
    }
  }

  const index = {
    generatedAt: now.toISOString(),
    commit: git(root, ['rev-parse', 'HEAD'])?.trim() || process.env.GITHUB_SHA || null,
    marketplace: { name: marketplace, repo },
    channels: {
      latest: { marketplace, addCommand: `/plugin marketplace add ${repo}` },
      stable: stable
        ? { marketplace: stable.name, addCommand: `/plugin marketplace add ${repo}#${STABLE_BRANCH}` }
        : null,
    },
    entries,
  };
  return { index, bodies, warnings };
}

const jsonBody = (value) => `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\`\n`;

const unique = (items) => [...new Set(items)];

/** Returns the plugin directory relative to the repo root, or null when it is not a local path inside it. */
function localSource(source, pluginRoot) {
  if (typeof source !== 'string') return null;
  const joined = source.startsWith('./') || !pluginRoot ? source : `${pluginRoot}/${source}`;
  const normalized = path.posix.normalize(joined).replace(/^\.\/|\/$/g, '');
  return normalized.startsWith('..') || path.posix.isAbsolute(normalized) ? null : normalized;
}

export function writeCatalog({ index, bodies }, out) {
  rmSync(out, { recursive: true, force: true });
  for (const [relative, content] of bodies) {
    const file = path.join(out, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'index.json'), JSON.stringify(index));
}

// ------------------------------------------------------------------------ cli

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const option = (name, fallback) => {
    const at = process.argv.indexOf(name);
    return at === -1 || !process.argv[at + 1] ? fallback : path.resolve(process.argv[at + 1]);
  };
  const root = option('--root', repoRoot);
  const out = option('--out', path.join(repoRoot, 'site/public/catalog'));
  const catalog = buildCatalog({ root });
  for (const warning of catalog.warnings) console.warn(`warning: ${warning}`);

  const plugins = catalog.index.entries.filter((entry) => entry.kind === 'plugin').length;
  // Never let CI replace a working site with an empty catalog.
  if (plugins === 0 && (process.env.CI || process.argv.includes('--strict'))) {
    console.error('error: the catalog has no plugins');
    process.exit(1);
  }
  writeCatalog(catalog, out);
  console.log(`catalog: ${plugins} plugins, ${catalog.index.entries.length - plugins} artifacts -> ${path.relative(process.cwd(), out)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
