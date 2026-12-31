import { describe, expect, it } from "vitest";
import { blockedBread, nightsOnRecord } from "./blocked-bread";
import type { BreadLoss, NightFloor } from "./night-floor";
import type { PastNight } from "./past-night";
import type { Plant } from "./plant";

const roll = {
  id: "roll",
  name: "Roll",
  kind: "bread" as const,
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};
const plant: Plant = {
  ovens: 1,
  changeMinutes: 8,
  ovenFrom: 1_200,
  ovenUntil: 1_680,
  carts: 40,
  warmUpMinutes: 90,
  coolingMinutes: 60,
  packingMinutes: 30,
  loadingMinutes: 20,
  mixerGrams: 90_000,
  mixerFriction: 12,
  pickupAt: 1_860,
  routes: [],
  baking: {},
  shelfLifeDays: {},
  allergens: {},
};
const held: BreadLoss = {
  id: "held",
  productId: "roll",
  units: 400,
  cause: "suspect",
  destination: "held",
  cartNumber: 1,
};

const night = (productionDate: string, losses: BreadLoss[]): PastNight => {
  const floor: NightFloor = {
    productionDate,
    carts: [],
    losses,
    stops: [],
    coldRoom: [],
    departures: [],
    signatures: [],
    cleaning: [],
  };
  const orders = [{ customerId: "market", productId: "roll", units: 1_200, originalUnits: 1_200 }];
  return {
    run: {
      productionDate,
      orders,
      stage: "dispatched",
      picked: [],
      recipes: [],
      produced: [],
      dispatched: orders,
      pickedCostCents: 0,
      extraUse: [],
    },
    floor,
    plant,
    specialOrders: [],
  };
};

describe("blocked bread", () => {
  it("names the lot and the other racks of the same bread and night", () => {
    expect(blockedBread([night("2026-08-12", [held])], [roll])).toEqual([
      { productionDate: "2026-08-12", loss: held, lot: "1208-01", otherCartNumbers: [2, 3] },
    ]);
  });

  it("leaves out a rack that was thrown away whole", () => {
    const thrownAway: BreadLoss = { ...held, id: "gone", destination: "discard", cartNumber: 3 };
    const [bread] = blockedBread([night("2026-08-12", [held, thrownAway])], [roll]);
    expect(bread?.otherCartNumbers).toEqual([2]);
  });

  it("is followed in the nights after it, once for each night", () => {
    const closed = night("2026-08-12", [held]);
    const tonight = night("2026-08-13", []);
    expect(blockedBread(nightsOnRecord(tonight, [closed]), [roll])).toHaveLength(1);
    expect(blockedBread(nightsOnRecord(closed, [closed]), [roll])).toHaveLength(1);
  });

  it("is no longer followed once it was decided", () => {
    const decided: BreadLoss = { ...held, decision: { outcome: "discarded", at: "2026-08-14T12:00:00Z" } };
    expect(blockedBread([night("2026-08-12", [decided])], [roll])).toEqual([]);
  });

  it("has the lot of the day when no rack was written down", () => {
    const [bread] = blockedBread([night("2026-08-12", [{ ...held, cartNumber: null }])], [roll]);
    expect(bread).toMatchObject({ lot: "1208", otherCartNumbers: [1, 2, 3] });
  });
});
