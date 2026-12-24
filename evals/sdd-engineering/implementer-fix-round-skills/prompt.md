Send this fix round to the `sdd-engineering:implementer` agent, then return its report verbatim, from its first line to its last:

Fix exactly these items, then rerun the checks. Plan: specs/quantity.plan.md. Spec: specs/quantity.md.
- AC-1 (task T1), `src/quantity.js:3`: 0 is accepted, the spec allows 1 to 99. Proposed fix: compare with 1 and add 0 to the test.
