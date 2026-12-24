import assert from "node:assert/strict";
import { test } from "node:test";
import { totalCents } from "../src/domain/order.ts";

test("totals all lines", () => {
  const order = { id: "o-1", lines: [{ sku: "a", quantity: 2, unitPriceCents: 150 }, { sku: "b", quantity: 1, unitPriceCents: 99 }] };
  assert.equal(totalCents(order), 399);
});
