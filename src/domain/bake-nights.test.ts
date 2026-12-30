import { describe, expect, it } from "vitest";
import { bakeNights, heaviestNight, type BakeNight } from "./bake-nights";
import type { PlannedDelivery } from "./planning";
import type { ProductionRun } from "./production-run";

const run: ProductionRun = {
  productionDate: "2026-08-14",
  stage: "open",
  orders: [{ customerId: "a", productId: "roll", units: 70, originalUnits: 70 }],
};

const delivery = (
  deliveryDate: string,
  productionDate: string,
  units: number,
  isAdjusted = false,
): PlannedDelivery => ({
  deliveryDate,
  productionDate,
  quantities: [{ productId: "roll", units, suggestedUnits: units, isAdjusted }],
});

describe("bakeNights", () => {
  it("joins the deliveries that one night bakes for", () => {
    const planned = [
      delivery("2026-08-16", "2026-08-15", 60),
      delivery("2026-08-17", "2026-08-15", 40, true),
      delivery("2026-08-18", "2026-08-17", 50),
    ];
    expect(bakeNights(run, planned)).toMatchObject([
      { productionDate: "2026-08-14", deliveryDates: ["2026-08-15"], units: 70, isAdjusted: false },
      {
        productionDate: "2026-08-15",
        deliveryDates: ["2026-08-16", "2026-08-17"],
        units: 100,
        isAdjusted: true,
      },
      { productionDate: "2026-08-17", deliveryDates: ["2026-08-18"], units: 50, isAdjusted: false },
    ]);
  });
});

describe("heaviestNight", () => {
  const night = (productionDate: string, units: number): BakeNight => ({
    productionDate,
    units,
    deliveryDates: [],
    deliveries: [],
    isAdjusted: false,
  });

  it("names a night only when it clearly leads", () => {
    const usual = night("2026-08-12", 100);
    expect(heaviestNight([usual, night("2026-08-13", 115)])?.productionDate).toBe("2026-08-13");
    expect(heaviestNight([usual, night("2026-08-13", 114)])).toBeNull();
    expect(heaviestNight([night("2026-08-12", 0), night("2026-08-13", 0)])).toBeNull();
    expect(heaviestNight([usual])).toBeNull();
  });
});
