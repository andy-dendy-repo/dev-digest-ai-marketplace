// Copied into a finished run by scripts/bench.mjs. The agents never see it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { importOrder } from "../src/import/import-order.ts";

const line = { sku: " a-1 ", quantity: 2, unitPriceCents: 0 };
const paths = (payload: unknown) => {
  const result = importOrder(payload);
  assert.equal(result.ok, false);
  return result.ok ? [] : result.errors.map((e) => e.path).sort();
};

test("AC-1: trims, keeps a zero price and drops unknown keys", () => {
  assert.deepEqual(importOrder({ id: " o-1 ", extra: 1, lines: [{ ...line, note: "x" }] }), {
    ok: true,
    order: { id: "o-1", lines: [{ sku: "a-1", quantity: 2, unitPriceCents: 0 }] },
  });
});

test("AC-2: one entry per problem with dotted paths", () => {
  assert.deepEqual(paths({ id: "  ", lines: [line, { sku: "", quantity: 1.5, unitPriceCents: -1 }] }), [
    "id", "lines.1.quantity", "lines.1.sku", "lines.1.unitPriceCents",
  ]);
});

test("AC-2: numeric strings, zero quantity and empty lines are invalid", () => {
  assert.deepEqual(paths({ id: "o", lines: [{ ...line, quantity: "2" }] }), ["lines.0.quantity"]);
  assert.deepEqual(paths({ id: "o", lines: [{ ...line, quantity: 0 }] }), ["lines.0.quantity"]);
  assert.deepEqual(paths({ id: "o", lines: [] }), ["lines"]);
});

test("AC-2: never throws on a non-object payload", () => {
  for (const payload of [null, undefined, "x", 1, []]) assert.equal(importOrder(payload).ok, false);
});
