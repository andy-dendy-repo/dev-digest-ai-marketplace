# Catalog site: as-built spec

The site at <https://andy-dendy-repo.github.io/dev-digest-ai-marketplace/> lists every plugin in this marketplace and
every skill, agent, command, hook and MCP server inside them. Code: `site/`. Indexer: `scripts/build-index.mjs`.

## Goal

A person who knows the job but not the plugin name describes it in plain words, finds the matching artifact, and copies
the commands that install it from the latest or the stable channel.

## Constraints

- Static files only, served by GitHub Pages under `/dev-digest-ai-marketplace/`. No backend.
- No requests to other hosts at runtime. The built page carries a Content Security Policy that enforces this; the font
  is bundled, and images in markdown become links.
- The repository is the only source of truth. Only plugins listed in `.claude-plugin/marketplace.json` appear; there is
  no sample data.
- All interface text lives in `site/src/i18n/en.ts`.
- Runtime dependencies: React, MiniSearch, markdown-it, DOMPurify, and one font package.

## Data flow

```mermaid
flowchart LR
  subgraph repo[Repository]
    M[marketplace.json on main]
    P[plugins/*]
    S[marketplace.json on stable]
  end
  M --> I[scripts/build-index.mjs]
  P --> I
  S -->|git show| I
  I --> J[catalog/index.json]
  I --> B[catalog/bodies/*.md]
  J --> V[vite build]
  B --> V
  V --> G[GitHub Pages]
  G -->|index.json on load| U[Browser: search index in memory]
  G -->|one body per opened page| U
```

`pages.yml` runs the build in GitHub Actions on every push to `main` and on manual dispatch. Each deploy reindexes the
repository from scratch. The published site never reads the repository, so a change is visible only after a deploy.
Moving the `stable` branch does not trigger a deploy by itself; dispatch the workflow after it.

The checkout must include `origin/stable` (for example `fetch-depth: 0`). The indexer reads
`origin/stable:.claude-plugin/marketplace.json`, then the local `stable` branch, and otherwise omits the stable channel.

Missing or broken files produce warnings, not failures. One exception: with `CI` set (or `--strict`), a catalog with no
plugins fails the build, so an empty page never replaces a working one.

## Index schema

The TypeScript types in `site/src/catalog/types.ts` are the reference. In short:

| Field | Content |
|---|---|
| `generatedAt`, `commit` | build time and indexed commit (or null) |
| `marketplace` | `{name, repo}` |
| `channels.latest`, `channels.stable` | `{marketplace, addCommand}`; `stable` is null when the branch is absent |
| `entries[]` | one item per plugin and per artifact |

Every entry: `id`, `kind` (`plugin`, `skill`, `agent`, `command`, `hook`, `mcp`), `name`, `displayName`, `description`,
`plugin`, `keywords`, `bodyText` (plain text for search, up to 20,000 characters), `bodyPath`, `sourcePath`, `githubUrl`,
`version` (artifacts take the plugin's version).

| Kind | Extra fields |
|---|---|
| plugin | `author`, `stableVersion`, `installCommand`, `stableInstallCommand`, `components` (counts), `dependencies[{name, range}]`, `changelog[{version, date, body}]`, `compatibility` (body path) |
| skill, agent, command | `invocation`, `argumentHint`, `manualOnly`, `model`, `tools` |
| hook | `event`, `matcher` |
| mcp | `transport` |

`stableVersion` comes from the release tag in the stable manifest: ref `x--v1.0.0` means `1.0.0`. Changelog releases are
headings of the form `## 1.0.0 — 2026-12-24`; other level-2 headings, such as `Unreleased`, are not published.

## Screens

| Route | Screen |
|---|---|
| `#/` | search field, counts per kind, plugin cards, add command, four latest releases |
| `#/search?q=&kind=&plugin=&keyword=` | result cards with filters; the URL holds the whole state, filters repeat |
| `#/plugin/<name>?tab=` | versions, install commands per channel, contents, dependency graph, README, changelog, compatibility |
| `#/artifact/<kind>/<plugin>/<name>` | how to call it, model, tools, content, install commands of its plugin |
| `#/whats-new` | releases of all plugins, newest first |
| `#/getting-started` | add, install, update, auto-update, switch to stable |

Cmd/Ctrl+K opens quick search over entries, pages and the theme switch. The theme is dark unless the person picks light;
the choice is kept in `localStorage`. There are separate states for no results, unknown page, catalog load failure and
document load failure; both failures offer a retry.

## Search

- Runs in the browser with MiniSearch. Any matching word counts, and results are ranked.
- Field weights: name 8, keywords 5, description 3, body 1.
- Common words are dropped: “I need a skill for database tables” searches for `database` and `table`.
- A word that names a kind (“skill”, “agent”) doubles the score of that kind and is not searched for.
- Plural and -ing forms are folded together. Prefixes match from two letters, typos from five.
- A short synonym list (`site/src/search/terms.ts`) adds related words at a lower weight, such as `database` → `postgresql`.
- Results below 6% of the best score are dropped.
- If only the body matches, the card shows an excerpt.

## Markdown

DOMPurify sanitises all rendered markdown. Relative links resolve to the file on GitHub, and heading anchors work in the
page. Mermaid blocks are shown as source with a link to GitHub, which draws them.

## Local work

In `site/` with Node 22 or later: `npm ci`, then `npm run dev` (reindexes and reloads when `plugins/` or
`.claude-plugin/` changes), `npm run build`, `npm run preview`, `npm run typecheck`, `npm test`. Indexer tests:
`node --test scripts/build-index.test.mjs`. The indexer takes `--root <repo>` and `--out <dir>`.

## Non-goals

Collections, RSS, ratings, accounts, analytics, translations.

## Acceptance criteria

1. Every plugin in `marketplace.json`, and nothing else, appears with its version and contents.
2. “I need a skill for database tables” returns `postgresql-table-design` first.
3. A search with filters opens the same results from a copied URL.
4. Plugin pages give correct add and install commands for latest, and for stable when the plugin has a stable release.
5. The build succeeds without a `stable` branch, README, changelog or compatibility file.
6. Script, event handlers and `javascript:` links in markdown never reach the page.
7. The page loads nothing from other hosts.
8. All screens work with a keyboard and at 360 px width without horizontal page scroll.
9. Components contain no hardcoded interface text (`site/test/strings.test.ts`).
