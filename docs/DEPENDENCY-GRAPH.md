# Dependency graph

## Install time
```mermaid
graph TD
  SDD["<b>sdd-engineering</b><br/>spec-creator, implementation-planner,<br/>implementer, plan-verifier<br/>run-plan, workflow-retro"]
  AR["<b>architecture-review</b><br/>architecture-reviewer"]
  RT["<b>research-tools</b><br/>researcher"]
  EP["<b>engineering-practices</b><br/>11 skills"]
  SDD -->|^1.0.0| EP
  SDD -->|^1.0.0| RT
  SDD -->|^1.0.0| AR
  AR -->|^1.0.0| EP
```
Release order follows the arrows backwards: `engineering-practices`, `research-tools`,
`architecture-review`, `sdd-engineering`. `release.mjs tag` computes it.

## Run time
```mermaid
graph LR
  subgraph sdd-engineering
    SC[spec-creator]
    IP[implementation-planner]
    RP[/run-plan/]
    IM[implementer]
    PV[plan-verifier]
  end
  RS[research-tools:researcher]
  RV[architecture-review:architecture-reviewer]
  SK[engineering-practices skills]
  SC --> RS
  IP --> RS
  RP --> IM
  RP --> PV
  RP --> RV
  IM --> SK
  IP --> SK
  RV --> SK
```
Components of another plugin are always referenced by their full name. `npm run validate` fails on an
unknown name or one whose plugin isn't a declared dependency.
