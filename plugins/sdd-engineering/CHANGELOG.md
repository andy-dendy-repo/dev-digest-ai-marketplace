# Changelog

## 1.1.0 — 2026-12-24

### Changed
- `implementer` loads only the skills its tasks name, through the `Skill` tool. 1.0.0 put nine skills into its
  context on every start, whatever the task was.

### Added
- The implementer's report has a `Skills loaded` line.

## 1.0.0 — 2026-12-24

### Added
- Agents `spec-creator`, `implementation-planner`, `implementer` and `plan-verifier`.
- Skills `run-plan` (approved plan to reviewed code, bounded fix loop) and `workflow-retro` (cost and shape of a run).
- Guard hook that enforces the read-only roles.
