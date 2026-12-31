import { expect, it } from "vitest";
import type { Product } from "@/domain/catalog";
import type { Plant } from "@/domain/plant";
import { localizationFor } from "@/i18n/localization";
import { describeLabel } from "./describe-label";

const product: Product = {
  id: "roll",
  name: "Roll",
  kind: "bread",
  bakedGrams: 50,
  salePriceCents: 58,
  orderStep: 10,
  recipe: { yieldUnits: 1_000, waterGrams: 0, items: [] },
};

const plant: Plant = {
  ovens: 1,
  carts: 30,
  ovenFrom: 1_260,
  ovenUntil: 1_680,
  changeMinutes: 5,
  mixingMinutes: 20,
  mixerGrams: 90_000,
  mixerFriction: 12,
  coldRoomCarts: 40,
  coolingRacks: 20,
  doughFrom: 480,
  shapedPerHour: 2_000,
  packedPerHour: 2_400,
  heatingMinutes: 40,
  packingMinutes: 40,
  loadingMinutes: 20,
  baking: {},
  routes: [],
  pickupAt: 1_800,
  shelfLifeDays: {},
  allergens: {},
};

it.each([
  [8, "Best before August 20"],
  [365, "Best before August 12, 2027"],
])("names the year only when a bread keeps until another one: %i days", (days, expected) => {
  const { lines } = describeLabel(localizationFor("en"), {
    cartNumber: 1,
    product,
    productionDate: "2026-08-12",
    ingredients: [],
    plant: { ...plant, shelfLifeDays: { roll: days } },
  });
  expect(lines).toContain("Made on August 12");
  expect(lines).toContain(expected);
});
