# Contributing

## Local setup
Node 22.18 or newer and Claude Code. The scripts have no dependencies; the site has its own `package.json`.
```sh
npm run validate                      # structure, references, paths, language
npm test                              # scripts and guard hook
npm --prefix site ci && npm run dev   # catalog with live reload
claude --plugin-dir plugins           # try the working tree in a session
```

## Rules
- `name` of a plugin never changes after release; use `displayName` for the label and the catalog's
  `renames` map for a real rename.
- `version` lives in `plugin.json` only. Every version has a changelog entry `## X.Y.Z — YYYY-MM-DD`.
- Refer to skills and agents by their full name (`engineering-practices:zod`), and only to plugins listed
  in `dependencies`.
- No absolute paths, no links that leave the plugin folder: a plugin is copied to a cache on its own.
  Use `${CLAUDE_SKILL_DIR}` and `${CLAUDE_PLUGIN_ROOT}`.
- Plugins stay project-neutral. Conventions come from the user's AGENTS.md or CLAUDE.md.
- Agents in plugins can't declare hooks. A read-only agent needs a row in `hooks/guard.mjs`; copy the file
  to every plugin that ships it.
- English only.

`npm run validate` enforces all of these except the first.

## Change a plugin
1. Branch, edit, and add the changelog entry.
2. New behaviour gets an eval that fails on the previous version.
3. `node scripts/release.mjs prepare <plugin> <X.Y.Z>`.
4. `npm run evals:smoke` and the evals of what you changed. They use your account and are not run in CI,
   which has no Claude credentials; commit the summary that `scripts/eval-report.mjs` prints to `docs/evals/`.
5. Open a pull request. *Validate marketplace* and *Catalog site build* are separate checks.
6. After the merge: [release it](docs/RELEASES.md).

## Add a plugin
Create `plugins/<name>/` with `.claude-plugin/plugin.json`, README, CHANGELOG and COMPATIBILITY, and add an
entry to `.claude-plugin/marketplace.json`. The catalog site picks it up on the next deploy.
