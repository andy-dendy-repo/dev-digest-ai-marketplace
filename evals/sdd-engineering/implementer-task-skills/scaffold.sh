#!/usr/bin/env bash
# One small task whose Skills line names exactly one skill. No dependencies, so nothing is installed.
set -euo pipefail
mkdir -p src test specs
printf '{"name":"quantity","private":true,"type":"module","scripts":{"test":"node --test"}}\n' > package.json
printf 'export const MAX_QUANTITY = 99;\n' > src/limits.js
cat > specs/quantity.md <<'T'
# Spec: Quantity
Status: approved

## Acceptance criteria (EARS)
- [ ] AC-1 (P1, event): WHEN `isQuantity` gets an integer from 1 to `MAX_QUANTITY`, the system shall return true, otherwise false.
T
cat > specs/quantity.plan.md <<'T'
# Quantity: implementation plan
Spec: specs/quantity.md · Spec status: approved · Plan status: approved

## Constraints
- No new dependencies. Zod is not installed: hand-write the check, and follow the skill only for where
  validation belongs.

## Tasks
- [ ] T1 Check a quantity → AC-1 → "accepts 1 to 99 only"

### T1. Check a quantity → AC-1
- Files: create src/quantity.js, create test/quantity.test.js
- Change: export `isQuantity(value)`
- Skills: engineering-practices:zod
- Tests: test/quantity.test.js › "accepts 1 to 99 only"
- Done when: `npm test` passes
T
git init -q -b main && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "chore: scaffold"
