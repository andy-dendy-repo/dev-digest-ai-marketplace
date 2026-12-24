import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import {
  buildCatalog,
  markdownToText,
  parseChangelog,
  parseDependencies,
  parseFrontmatter,
  parseStable,
  parseYaml,
  toList,
  versionFromRef,
  writeCatalog,
} from './build-index.mjs';

const temporary = [];
after(() => temporary.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function tree(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'catalog-'));
  temporary.push(root);
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  }
  return root;
}

const marketplace = (...names) => ({
  name: 'dev-digest-ai-marketplace',
  plugins: names.map((name) => ({ name, source: `./plugins/${name}` })),
});

describe('frontmatter', () => {
  it('folds and keeps block scalars', () => {
    const { data, body } = parseFrontmatter(
      '---\nname: zod\ndescription: >\n  First line\n  second: line.\n\n  New paragraph.\nnotes: |\n  a\n    b\ncompact: >-\n  x\n  y\n---\n\n# Title\n',
    );
    assert.equal(data.name, 'zod');
    assert.equal(data.description, 'First line second: line.\nNew paragraph.\n');
    assert.equal(data.notes, 'a\n  b\n');
    assert.equal(data.compact, 'x y');
    assert.equal(body, '# Title\n');
  });

  it('reads quoted, plain and multi-line scalars', () => {
    const data = parseYaml(
      `a: "say \\"hi\\": now # not a comment"\nb: 'it''s'\nc: plain (a range: x) text # comment\nd: one\n  two\nversion: 1.10\nflag: true\nempty:\nlast: z`,
    );
    assert.deepEqual(data, {
      a: 'say "hi": now # not a comment',
      b: "it's",
      c: 'plain (a range: x) text',
      d: 'one two',
      version: '1.10',
      flag: true,
      empty: null,
      last: 'z',
    });
  });

  it('reads lists and nested maps', () => {
    const data = parseYaml(
      'skills:\n  - one\n  - "two"\nsame:\n- three\ninline: [a, "b, c", d]\nhooks:\n  PreToolUse:\n    - matcher: Bash\n      hooks:\n        - type: command\n          command: ./x.sh\nmetadata:\n  tags: x, y\n',
    );
    assert.deepEqual(data.skills, ['one', 'two']);
    assert.deepEqual(data.same, ['three']);
    assert.deepEqual(data.inline, ['a', 'b, c', 'd']);
    assert.deepEqual(data.hooks.PreToolUse, [{ matcher: 'Bash', hooks: [{ type: 'command', command: './x.sh' }] }]);
    assert.equal(data.metadata.tags, 'x, y');
  });

  it('returns null data without frontmatter and survives an empty block', () => {
    assert.deepEqual(parseFrontmatter('# Only\n\n---\n\ntext'), { data: null, body: '# Only\n\n---\n\ntext' });
    assert.deepEqual(parseFrontmatter('---\n---\nbody'), { data: {}, body: 'body' });
  });

  it('splits tool lists without breaking patterns', () => {
    assert.deepEqual(toList('Read, Bash(git add:*, git commit:*), Grep'), ['Read', 'Bash(git add:*, git commit:*)', 'Grep']);
    assert.deepEqual(toList('Read Bash(git add:*) Grep'), ['Read', 'Bash(git add:*)', 'Grep']);
    assert.deepEqual(toList(['Read', 'Grep']), ['Read', 'Grep']);
    assert.deepEqual(toList(null), []);
  });
});

describe('changelog', () => {
  it('reads versions, dates and bodies', () => {
    const releases = parseChangelog(
      '# Changelog\n\n## Unreleased\n- later\n\n## 1.1.0 — 2026-12-25\n\n- New\n\n```md\n## 9.9.9\n```\n\n## [1.0.0] - 2026-12-24\n### Added\n- First\n\n## 0.9.0\n',
    );
    assert.deepEqual(
      releases.map(({ version, date }) => [version, date]),
      [['1.1.0', '2026-12-25'], ['1.0.0', '2026-12-24'], ['0.9.0', null]],
    );
    assert.equal(releases[0].body, '- New\n\n```md\n## 9.9.9\n```');
    assert.equal(releases[1].body, '### Added\n- First');
  });
});

describe('stable channel', () => {
  it('derives versions from release tags', () => {
    assert.equal(versionFromRef('sdd-engineering--v1.0.0', 'sdd-engineering'), '1.0.0');
    assert.equal(versionFromRef('x--v2.0.0-rc.1'), '2.0.0-rc.1');
    assert.equal(versionFromRef('other--v1.0.0', 'x'), null);
    assert.equal(versionFromRef('main'), null);
    assert.equal(versionFromRef(undefined), null);
  });

  it('rejects manifests without a name or plugins', () => {
    assert.equal(parseStable({}), null);
    assert.equal(parseStable(null), null);
  });

  it('reads the manifest from the stable branch', () => {
    const root = tree({
      '.claude-plugin/marketplace.json': marketplace('x', 'y'),
      'plugins/x/.claude-plugin/plugin.json': { name: 'x', version: '1.1.0' },
      'plugins/y/.claude-plugin/plugin.json': { name: 'y', version: '1.1.0' },
    });
    const git = (...args) =>
      execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'pipe' });
    git('init', '-q', '-b', 'stable');
    const latest = readFileSync(path.join(root, '.claude-plugin/marketplace.json'), 'utf8');
    const source = { source: 'git-subdir', url: 'https://example.com/r.git', path: 'plugins/x', ref: 'x--v1.0.0', sha: 'a'.repeat(40) };
    writeFileSync(
      path.join(root, '.claude-plugin/marketplace.json'),
      JSON.stringify({ name: 'dev-digest-ai-marketplace-stable', plugins: [{ name: 'x', source }] }),
    );
    git('add', '.claude-plugin');
    git('-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'stable');
    writeFileSync(path.join(root, '.claude-plugin/marketplace.json'), latest);

    const { index } = buildCatalog({ root });
    const [x, y] = index.entries;
    assert.equal(index.channels.stable.marketplace, 'dev-digest-ai-marketplace-stable');
    assert.equal(index.channels.stable.addCommand, '/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace#stable');
    assert.equal(x.version, '1.1.0');
    assert.equal(x.stableVersion, '1.0.0');
    assert.equal(x.stableInstallCommand, '/plugin install x@dev-digest-ai-marketplace-stable');
    assert.equal(y.stableVersion, null);
    assert.equal(y.stableInstallCommand, null);
    assert.match(index.commit, /^[0-9a-f]{40}$/);
  });
});

describe('catalog', () => {
  it('indexes every artifact kind of a listed plugin', () => {
    const root = tree({
      '.claude-plugin/marketplace.json': marketplace('demo'),
      'plugins/demo/.claude-plugin/plugin.json': {
        name: 'demo',
        version: '1.0.0',
        description: 'Demo plugin',
        keywords: ['sdd'],
        dependencies: ['demo', { name: 'other', version: '^1.0.0' }],
      },
      'plugins/demo/README.md': '# Demo',
      'plugins/demo/CHANGELOG.md': '## 1.0.0 — 2026-12-24\n\n- First',
      'plugins/demo/COMPATIBILITY.md': 'Works.',
      'plugins/demo/skills/tables/SKILL.md': '---\nname: tables\ndescription: Design tables\nmetadata:\n  tags: sql, db\n---\n# Tables',
      'plugins/demo/skills/hidden/SKILL.md': '---\nname: hidden\ndescription: H\nuser-invocable: false\n---\n',
      'plugins/demo/agents/planner.md': '---\nname: planner\ndescription: Plans\nmodel: opus\ntools: Read, Grep\n---\nPlan.',
      'plugins/demo/agents/README.md': 'not an agent',
      'plugins/demo/commands/go.md': '---\ndescription: Go\nargument-hint: [target]\n---\nGo.',
      'plugins/demo/hooks/hooks.json': { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './g.sh' }] }] } },
      'plugins/demo/.mcp.json': { mcpServers: { docs: { command: 'node', args: ['server.js'] } } },
      'plugins/unlisted/.claude-plugin/plugin.json': { name: 'unlisted', version: '1.0.0' },
    });
    const { index, bodies, warnings } = buildCatalog({ root, now: new Date('2026-12-24T00:00:00Z') });
    assert.deepEqual(index.entries.map((entry) => entry.id), [
      'plugin:demo',
      'skill:demo/hidden',
      'skill:demo/tables',
      'agent:demo/planner',
      'command:demo/go',
      'hook:demo/pretooluse',
      'mcp:demo/docs',
    ]);
    const [plugin, hidden, tables, planner, go, hook] = index.entries;
    assert.deepEqual(plugin.components, { skill: 2, agent: 1, command: 1, hook: 1, mcp: 1 });
    assert.deepEqual(plugin.dependencies, [{ name: 'demo', range: null }, { name: 'other', range: '^1.0.0' }]);
    assert.equal(plugin.installCommand, '/plugin install demo@dev-digest-ai-marketplace');
    assert.equal(plugin.githubUrl, 'https://github.com/andy-dendy-repo/dev-digest-ai-marketplace/tree/main/plugins/demo');
    assert.equal(bodies.get(plugin.compatibility), 'Works.');
    assert.equal(hidden.invocation, null);
    assert.equal(tables.invocation, '/demo:tables');
    assert.deepEqual(tables.keywords, ['sql', 'db']);
    assert.equal(bodies.get(tables.bodyPath), '# Tables');
    assert.equal(planner.invocation, '@agent-demo:planner');
    assert.equal(planner.model, 'opus');
    assert.deepEqual(planner.tools, ['Read', 'Grep']);
    assert.equal(go.argumentHint, '[target]');
    assert.equal(hook.event, 'PreToolUse');
    assert.equal(hook.matcher, 'Bash');
    assert.equal(index.channels.stable, null);
    assert.ok(warnings.some((warning) => warning.includes('depends on other')));
  });

  it('degrades to warnings when files are missing or broken', () => {
    const root = tree({
      '.claude-plugin/marketplace.json': {
        name: 'dev-digest-ai-marketplace',
        plugins: [
          { name: 'bare', source: './plugins/bare', description: 'From the marketplace', version: '0.1.0' },
          { name: 'gone', source: './plugins/gone' },
          { name: 'escape', source: '../outside' },
          { source: './plugins/bare' },
        ],
      },
      'plugins/bare/.claude-plugin/plugin.json': '{ broken',
      'plugins/bare/skills/empty/notes.md': 'no SKILL.md here',
    });
    const { index, warnings } = buildCatalog({ root });
    assert.deepEqual(index.entries.map((entry) => entry.id), ['plugin:bare']);
    const [bare] = index.entries;
    assert.equal(bare.version, '0.1.0');
    assert.equal(bare.description, 'From the marketplace');
    assert.equal(bare.bodyPath, null);
    assert.equal(bare.compatibility, null);
    assert.deepEqual(bare.changelog, []);
    for (const expected of ['not valid JSON', 'README.md is missing', 'CHANGELOG.md is missing', 'SKILL.md is missing', 'gone:', 'escape:', 'valid name']) {
      assert.ok(warnings.some((warning) => warning.includes(expected)), `expected a warning about "${expected}"`);
    }
  });

  it('writes an empty catalog when there is no marketplace manifest', () => {
    const root = tree({ 'README.md': '# Nothing yet' });
    const catalog = buildCatalog({ root });
    assert.deepEqual(catalog.index.entries, []);
    assert.equal(catalog.index.marketplace.name, 'dev-digest-ai-marketplace');
    const out = path.join(root, 'out');
    mkdirSync(out);
    writeFileSync(path.join(out, 'stale.md'), 'old');
    writeCatalog(catalog, out);
    assert.deepEqual(JSON.parse(readFileSync(path.join(out, 'index.json'), 'utf8')).entries, []);
    assert.equal(existsSync(path.join(out, 'stale.md')), false);
  });
});

it('normalises dependencies', () => {
  assert.deepEqual(parseDependencies(['a', 'b@^1.2.0', { name: 'c', version: '~2.0.0' }, { version: '1' }, null]), [
    { name: 'a', range: null },
    { name: 'b', range: '^1.2.0' },
    { name: 'c', range: '~2.0.0' },
  ]);
  assert.deepEqual(parseDependencies(undefined), []);
});

it('strips markdown to searchable text', () => {
  assert.equal(markdownToText('# Title\n\nSee [docs](./x.md) and `code`.\n\n```sql\nSELECT 1\n```\n| a | b |\n|---|---|'), 'Title See docs and code . SELECT 1 a b');
});
