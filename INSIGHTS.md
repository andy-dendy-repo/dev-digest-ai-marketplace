# Insights

Lessons that cost time and aren't obvious from the code. Newest first.

- **2026-12-24: `npm test` can't start inside the eval sandbox with Homebrew's Node.** It may not read
  `openssl.cnf`, and only `EVAL_*` variables can be passed in. The implementer then honestly reports `partial`, so
  these evals grade the written code and the loaded skills, not the status line.
- **2026-12-24: a skill with `allowed-tools` needs approval through the `Skill` tool.** Headless, without `Skill` in
  `--allowedTools`, `drizzle-orm-patterns` was denied and `zod` was not. Preloading never showed this.
- **2026-12-24: the plan decides whether a read-only verifier can verify.** In the first real project the plan's
  proof was `npm run build`. The guard blocked it, the verifier reported gaps, and the run ended `BLOCKED` with
  correct code. `tsc --noEmit` in *Done when* and the check commands in CLAUDE.md fixed it.
- **2026-12-24: headless permission rules match plain commands only.** `Bash(npx tsc*)` and `Bash(echo *)` together
  still deny `npx tsc --noEmit; echo exit=$?`. Agents write such chains by habit; tell them not to in CLAUDE.md.
- **2026-12-24: unticked plan checkboxes cost two fix rounds.** `plan-verifier` read `- [ ] T1` as not done. Nobody
  is told to tick them. Open for the next release.
- **2026-12-24: guard rails need allowlists per tool.** A deny list of write flags let `--import=data:…`,
  `go test -exec`, `--outputFile` and git's abbreviated `--outp=x` through. A review found it, not the tests.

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
