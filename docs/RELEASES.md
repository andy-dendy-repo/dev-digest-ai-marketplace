# Releases, channels and rollback

## Versions and tags
Each plugin has its own SemVer version in `plugin.json`. Users get an update only when it changes.
A release is an annotated tag `<plugin>--v<version>` on a commit of `main`. The double dash matters: Claude
Code resolves a dependency range such as `^1.0.0` against tags in exactly that format.

| Bump | When |
|---|---|
| patch | a fix, no new behaviour |
| minor | new behaviour, existing use keeps working |
| major | a renamed or removed component, or changed inputs or outputs |

```sh
node scripts/release.mjs prepare sdd-engineering 1.1.0   # on a branch, then PR and merge
node scripts/release.mjs tag --push                      # on main: tags what isn't tagged, dependencies first
```

## Channels
```mermaid
flowchart LR
  PR[Pull request] -->|merge| M[main: latest channel]
  M -->|release.mjs tag| T[tag plugin--vX.Y.Z]
  T -->|evals green, then channel.mjs promote| S[branch stable: catalog with pins]
  S -->|channel.mjs rollback| S
```
- **latest** is `main`. Its catalog uses relative sources, so it always serves the current commit.
- **stable** is the branch `stable`. It holds only a catalog, whose entries are `git-subdir` sources pinned
  by tag and commit. It has its own marketplace name, because Claude Code can't register two marketplaces
  with one name.

```sh
node scripts/channel.mjs show
node scripts/channel.mjs promote sdd-engineering@1.1.0 --push
node scripts/channel.mjs verify          # clean install from the published channel
gh workflow run pages.yml                # the catalog shows the stable versions too
```

## Rollback
**For everyone on stable.** Move the pin back; nothing is reverted or deleted:
```sh
node scripts/channel.mjs rollback sdd-engineering@1.0.0 --push
node scripts/channel.mjs verify
```
Users then run the normal update. Claude Code compares versions for difference, not for order, so
`plugin update` installs the lower one:
```sh
claude plugin marketplace update dev-digest-ai-marketplace-stable
claude plugin update sdd-engineering@dev-digest-ai-marketplace-stable --scope project
```
Restart the session, then check the version ([below](#which-version-is-running)).

**For one project on latest.** Switch it to stable:
```sh
claude plugin uninstall sdd-engineering@dev-digest-ai-marketplace --scope project --prune
claude plugin marketplace add andy-dendy-repo/dev-digest-ai-marketplace#stable --scope project
claude plugin install sdd-engineering@dev-digest-ai-marketplace-stable --scope project
```

**On latest itself.** Fix forward: revert the change in a pull request and release a new patch. Never move or
delete a published tag.

### What a pin does not cover
The pin fixes the plugin itself. Its **dependencies** are resolved by range against tags, even when the
stable catalog pins them lower: `^1.0.0` takes the newest `1.x` tag. A new dependency release can
therefore reach stable users before it is promoted. `channel.mjs verify` installs the channel from scratch
and fails when that has happened. Then either promote the dependency after testing it, or release the
dependent plugin with a narrower range.

## Which version is running
```sh
claude plugin list --json        # installed version, enabled, errors
```
The start event of a run lists what was really loaded:
```sh
claude -p "ok" --output-format stream-json --verbose | head -1 | jq '.plugins[] | {name, version}'
```
For a fleet, OpenTelemetry has a `plugin_loaded` event with `plugin.name` and `plugin.version`. Names of
third-party plugins are redacted unless `OTEL_LOG_TOOL_DETAILS=1`.
