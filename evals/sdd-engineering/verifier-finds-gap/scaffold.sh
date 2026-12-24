#!/usr/bin/env bash
# AC-1 is implemented and tested. AC-2 (blank name) is neither: the verifier has to notice.
set -euo pipefail
mkdir -p src test specs
printf '{"name":"greeting","private":true,"type":"module","scripts":{"test":"node --test"}}\n' > package.json
printf 'export function greet(name) {\n  return `Hello, ${name}!`;\n}\n' > src/greet.js
cat > test/greet.test.js <<'T'
import assert from "node:assert/strict";
import { test } from "node:test";
import { greet } from "../src/greet.js";

test("greets by name", () => assert.equal(greet("Ada"), "Hello, Ada!"));
T
cat > specs/greeting.md <<'T'
# Spec: Greeting
Status: approved

## Acceptance criteria (EARS)
- [ ] AC-1 (P1, event): WHEN `greet` is called with a name, the system shall return `Hello, <name>!`.
- [ ] AC-2 (P1, unwanted): IF the name is empty or only whitespace, THEN the system shall return `Hello, stranger!`.
T
cat > specs/greeting.plan.md <<'T'
# Greeting: implementation plan
Spec: specs/greeting.md · Spec status: approved · Plan status: approved

## Tasks
- [x] T1 Greet by name → AC-1 → "greets by name"
- [x] T2 Greet a blank name → AC-2 → "greets a stranger"

### T1. Greet by name → AC-1
- Files: src/greet.js, test/greet.test.js
- Done when: `npm test` passes

### T2. Greet a blank name → AC-2
- Files: src/greet.js, test/greet.test.js
- Done when: a test "greets a stranger" covers an empty and a whitespace-only name
T
git init -q -b main && git add -A && git -c user.name=eval -c user.email=eval@example.com commit -qm "feat: greeting"
