import { describe, expect, it } from "vitest";
import type { Order, ProductionRun } from "@/domain/production-run";
import { localizationFor } from "@/i18n/localization";
import { nightOn } from "@/domain/test-night";
import { describeShippedChange } from "./order-groups";

const orderOf = (productId: string, units: number): Order => ({
  customerId: "moon",
  productId,
  units,
  originalUnits: units,
});
const orders = [orderOf("roll", 500), orderOf("loaf", 200)];
const open: ProductionRun = { ...nightOn("2026-08-12"), stage: "open", orders };
const shipping = (rolls: number, loaves: number): ProductionRun => ({
  ...open,
  stage: "dispatched",
  picked: [],
  recipes: [],
  produced: [],
  pickedCostCents: 0,
  extraUse: [],
  dispatched: [
    { customerId: "moon", productId: "roll", units: rolls },
    { customerId: "moon", productId: "loaf", units: loaves },
    { customerId: "sun", productId: "roll", units: 900 },
  ],
});
const moon = {
  units: 700,
  lines: orders.map((order) => ({ order, name: order.productId, label: order.productId, step: 10 })),
};

describe("what is said about the order of a customer once the night is closed", () => {
  it.each<[string, ProductionRun, string | null, string | null]>([
    ["is nothing while the night is open", open, null, null],
    ["is nothing when everything was shipped as ordered", shipping(500, 200), null, null],
    ["is the total that was shipped when it changed", shipping(400, 200), "600 shipped", "saíram 600"],
    [
      "is that it changed when one bread replaced another",
      shipping(400, 300),
      "not shipped as ordered",
      "saiu diferente do pedido",
    ],
  ])("%s", (_, run, english, portuguese) => {
    expect(describeShippedChange(localizationFor("en"), run, moon)).toBe(english);
    expect(describeShippedChange(localizationFor("pt-BR"), run, moon)).toBe(portuguese);
  });
});
