import type { Product, Recipe } from "./catalog";
import { doughGramsPerUnit } from "./costing";
import type { Plant } from "./plant";
import { roundUpToScale, type IngredientQuantity } from "./production-run";

const DOUGH_CELSIUS = 23;
const COLDEST_TAP_WATER = 4;
const PIECE_TOLERANCE = 0.03;
export const MAX_MIXING_MINUTES = 120;

export type DoughSheet = {
  doughs: number;
  unitsPerDough: number;
  waterGrams: number;
  items: IngredientQuantity[];
  toppings: IngredientQuantity[];
  pieceGrams: { from: number; to: number };
};

export function doughSheet(
  { recipe }: Pick<Product, "recipe">,
  units: number,
  { mixerGrams }: Pick<Plant, "mixerGrams">,
): DoughSheet {
  const inTheMixer = recipe.items.filter(({ isTopping }) => !isTopping);
  const pieceGrams = doughGramsPerUnit({ ...recipe, items: inTheMixer });
  const doughs = Math.max(1, Math.ceil((units * pieceGrams) / mixerGrams));
  const share = units / doughs / recipe.yieldUnits;
  const inEachDough = (items: Recipe["items"]) =>
    items.map(({ ingredientId, grams }) => ({ ingredientId, grams: roundUpToScale(grams * share) }));
  return {
    doughs,
    unitsPerDough: Math.round(units / doughs),
    waterGrams: roundUpToScale(recipe.waterGrams * share),
    items: inEachDough(inTheMixer),
    toppings: inEachDough(recipe.items.filter(({ isTopping }) => isTopping)),
    pieceGrams: {
      from: Math.round(pieceGrams * (1 - PIECE_TOLERANCE)),
      to: Math.round(pieceGrams * (1 + PIECE_TOLERANCE)),
    },
  };
}

export function waterCelsius(
  flourCelsius: number,
  roomCelsius: number,
  { mixerFriction }: Pick<Plant, "mixerFriction">,
): { celsius: number; needsIce: boolean; doughCelsius: number } {
  const withoutWater = flourCelsius + roomCelsius + mixerFriction;
  const celsius = Math.max(0, Math.round(DOUGH_CELSIUS * 3 - withoutWater));
  return {
    celsius,
    needsIce: celsius < COLDEST_TAP_WATER,
    doughCelsius: Math.round((withoutWater + celsius) / 3),
  };
}
