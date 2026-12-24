# dev-digest-ai-marketplace

A Claude Code plugin marketplace for spec-driven development: agents and skills that turn a request into a
spec, a plan and reviewed code, plus the reusable plugins they are built from.

**Catalog:** https://andy-dendy-repo.github.io/dev-digest-ai-marketplace/

## Install
```
/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace
/plugin install sdd-engineering@dev-digest-ai-marketplace
```

| Plugin | What you get | Depends on |
|---|---|---|
| [sdd-engineering](plugins/sdd-engineering/README.md) | `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`, `/run-plan`, `/workflow-retro` | the three below |
| [architecture-review](plugins/architecture-review/README.md) | `architecture-reviewer` agent | engineering-practices |
| [research-tools](plugins/research-tools/README.md) | `researcher` agent | none |
| [engineering-practices](plugins/engineering-practices/README.md) | 11 skills for TypeScript stacks | none |

## Channels
| Channel | Add it with | What it serves |
|---|---|---|
| latest | `/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace` | the current `main` |
| stable | `/plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace#stable` | releases promoted after their evals passed, pinned by tag and commit |

Use one channel per project: they carry the same plugins under two marketplace names.

## Update
Refreshing the catalog and updating a plugin are two steps:
```
claude plugin marketplace update dev-digest-ai-marketplace
claude plugin update sdd-engineering@dev-digest-ai-marketplace --scope project
```
To have Claude Code do both at startup, turn on auto-update for the marketplace in `/plugin` →
*Marketplaces*, or set it for the whole project in `.claude/settings.json`:
```json
{
  "extraKnownMarketplaces": {
    "dev-digest-ai-marketplace": {
      "source": { "source": "github", "repo": "andy-dendy-repo/dev-digest-ai-marketplace" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": { "sdd-engineering@dev-digest-ai-marketplace": true }
}
```

## Repository
```
.claude-plugin/marketplace.json   the catalog of the latest channel
plugins/                          one folder per plugin
evals/                            behaviour checks for `claude plugin eval`
bench/                            fixture, hidden tests and results of the cost experiment
scripts/                          validate, release, channel, bench, build-index
site/                             the catalog web app (React, GitHub Pages)
docs/                             specifications, releases and rollback, cost baseline
```
How to change something: [CONTRIBUTING.md](CONTRIBUTING.md). How releases and rollback work:
[docs/RELEASES.md](docs/RELEASES.md). What a workflow costs: [docs/COST-BASELINE.md](docs/COST-BASELINE.md).

MIT, with third-party skills credited in [NOTICE.md](plugins/engineering-practices/NOTICE.md).
