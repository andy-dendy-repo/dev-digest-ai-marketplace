#!/usr/bin/env bash
# T1 is implemented with a bug: 0 is accepted. A review item asks for the fix.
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
printf 'import { MAX_QUANTITY } from "./limits.js";\n\nexport const isQuantity = (value) => Number.isInteger(value) && value >= 0 && value <= MAX_QUANTITY;\n' > src/quantity.js
cat > test/quantity.test.js <<'T'
import assert from "node:assert/strict";
import { test } from "node:test";
import { isQuantity } from "../src/quantity.js";

test("accepts 1 to 99 only", () => assert.deepEqual([1, 99, 100, 1.5].map(isQuantity), [true, true, false, false]));
T
git init -q -b main && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "feat: quantity"
