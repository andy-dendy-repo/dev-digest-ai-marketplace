# Insights

Lessons that cost time and aren't obvious from the code. Newest first.

- **2026-12-24: a pinned catalog doesn't pin dependencies.** With `sha` on 1.0.0 in the catalog and a 1.1.0 tag
  in the repository, `^1.0.0` still installed 1.1.0. A `dependencies` override in the marketplace entry
  didn't help: `plugin.json` won. Hence `channel.mjs verify`.
- **2026-12-24: `plugin update` can go down.** It installs whatever version the catalog names if it differs from
  the installed one, so moving a pin back is a complete rollback.
- **2026-12-24: hooks in plugin agents are dropped silently.** Agents that were read-only through frontmatter
  hooks in a project become writable when moved to a plugin. Use the plugin's `hooks.json` and `agent_type`.
- **2026-12-24: `claude plugin eval` has a containment root.** `plugins:` in a case may only name folders under
  the evaluated target, so a suite that needs sibling plugins has to sit above them.
- **2026-12-24: `skills:` preloading works across plugins** with full names, and is paid for on every spawn.
