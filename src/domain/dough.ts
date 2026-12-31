import type { Product } from "./catalog";
import { doughGramsPerUnit } from "./costing";
import type { Plant } from "./plant";
import { roundUpToScale, type IngredientQuantity } from "./production-run";

export const DOUGH_CELSIUS = 23;
const COLDEST_TAP_WATER = 4;

export type DoughSheet = {
  doughs: number;
  unitsPerDough: number;
  waterGrams: number;
  items: IngredientQuantity[];
  pieceGrams: number;
};

export function doughSheet(
  { recipe }: Pick<Product, "recipe">,
  units: number,
  { mixerGrams }: Pick<Plant, "mixerGrams">,
): DoughSheet {
  const pieceGrams = doughGramsPerUnit(recipe);
  const doughs = Math.max(1, Math.ceil((units * pieceGrams) / mixerGrams));
  const share = units / doughs / recipe.yieldUnits;
  return {
    doughs,
    unitsPerDough: Math.round(units / doughs),
    waterGrams: roundUpToScale(recipe.waterGrams * share),
    items: recipe.items.map(({ ingredientId, grams }) => ({ ingredientId, grams: roundUpToScale(grams * share) })),
    pieceGrams: Math.round(pieceGrams),
  };
}

export function waterCelsius(
  flourCelsius: number,
  roomCelsius: number,
  { mixerFriction }: Pick<Plant, "mixerFriction">,
): { celsius: number; needsIce: boolean } {
  const celsius = Math.round(DOUGH_CELSIUS * 3 - (flourCelsius + roomCelsius + mixerFriction));
  return { celsius: Math.max(0, celsius), needsIce: celsius < COLDEST_TAP_WATER };
}
