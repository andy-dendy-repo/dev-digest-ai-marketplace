# Spec: Import an order payload
Status: approved
Affected modules: orders

## Problem and user
Partners send orders as JSON. Callers need a domain `Order`, or a list of what is wrong with the payload.

## Acceptance criteria (EARS)
- [ ] AC-1 (P1, event): WHEN `importOrder` receives a valid payload, the system shall return
  `{ ok: true, order }`, where `order` is the domain order with whitespace around `id` and `sku` removed.
- [ ] AC-2 (P1, unwanted): IF the payload is invalid, THEN the system shall return `{ ok: false, errors }`
  with one entry per problem, each `{ path, message }`, where `path` joins keys and indexes with dots
  (`lines.0.quantity`), and shall not throw.

A payload is valid when `id` and every `sku` are non-empty after trimming, `lines` has at least one line,
`quantity` is a positive integer and `unitPriceCents` is a non-negative integer. Numbers sent as strings
are invalid. Unknown keys are ignored and don't reach the order.

## Goals / Non-goals
- Non-goal: currencies, discounts, persistence.
