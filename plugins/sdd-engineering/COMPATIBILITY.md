# Compatibility

- **Claude Code:** verified with 2.1.332.
- **Dependencies (`^1.0.0`):** `engineering-practices`, `research-tools`, `architecture-review`.
- **Runtime:** `git`, and `node` 18 or newer on `PATH` for the guard hook and `workflow-retro`.
- **Stacks:** the workflow is stack-neutral. The skills it applies target TypeScript; elsewhere the project's own instructions lead.
- **Non-interactive use:** `claude -p "/sdd-engineering:run-plan plan:<path>"` works when the needed tools, `Skill` included, are allowed with `--allowedTools`.
