# Changelog

## 1.1.0 — 2026-12-24

### Changed
- `implementer` loads only the skills its tasks name, through the `Skill` tool. 1.0.0 put nine skills into its
  context on every start, whatever the task was.
- `run-plan` passes the plan task and the skill behind each item to a fix round, and lists skills that couldn't
  be loaded under *For a human*.
- Unattended runs need `Skill` in `--allowedTools`, or a skill that requests tools of its own is denied.

### Added
- The implementer's report has a `Skills loaded` line.

## 1.0.0 — 2026-12-24

### Added
- Agents `spec-creator`, `implementation-planner`, `implementer` and `plan-verifier`.
- Skills `run-plan` (approved plan to reviewed code, bounded fix loop) and `workflow-retro` (cost and shape of a run).
- Guard hook that enforces the read-only roles.
