import { addDays } from "@/domain/calendar";
import { ingredientCostCents } from "@/domain/costing";
import { storeroomLosses, type StoreroomLoss } from "@/domain/storeroom-losses";
import type { StockLossReason } from "@/domain/stock";
import { buildCatalog } from "./catalog-data";
import type { DemoState } from "./demo-state";

const BEFORE_THE_START: { days: number; ingredientId: string; grams: number; reason: StockLossReason }[] = [
  { days: 4, ingredientId: "wheat-flour", grams: 12_000, reason: "damaged" },
  { days: 11, ingredientId: "fresh-yeast", grams: 2_500, reason: "expired" },
  { days: 18, ingredientId: "liquid-egg", grams: 4_000, reason: "spoiled" },
  { days: 23, ingredientId: "sugar", grams: 3_000, reason: "unknown" },
];

export function everyStoreroomLoss(state: DemoState): StoreroomLoss[] {
  const { ingredients } = buildCatalog("en");
  const fictional = BEFORE_THE_START.flatMap(({ days, ingredientId, grams, reason }): StoreroomLoss[] => {
    const ingredient = ingredients.find(({ id }) => id === ingredientId);
    if (!ingredient) return [];
    const lossCents = Math.round(ingredientCostCents(ingredient, grams));
    return [{ occurredOn: addDays(state.startedOn, -days), ingredientId, grams, reason, lossCents }];
  });
  return [...fictional, ...storeroomLosses(state.movements)];
}
