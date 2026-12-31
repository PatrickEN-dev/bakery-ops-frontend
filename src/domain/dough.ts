import type { Product, Recipe } from "./catalog";
import { doughGramsPerUnit } from "./costing";
import { isAccepted, type DoughRecord } from "./night-floor";
import { MINUTES_PER_DAY, minutesOfClock, type Plant } from "./plant";
import { roundUpToScale, type IngredientQuantity } from "./production-run";

const DOUGH_CELSIUS = 23;
const COLDEST_TAP_WATER = 4;
const PIECE_TOLERANCE = 0.03;
const WRONG_PIECE_FROM = 0.05;
export const MAX_PIECE_GRAMS = 5_000;
export const MAX_MIXING_MINUTES = 120;

type DoughSheet = {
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
  const inTheMixer = itemsInTheMixer(recipe);
  const pieceGrams = rawPieceGrams(recipe);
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

export function isPieceRight({ recipe }: Pick<Product, "recipe">, grams: number): boolean {
  const right = rawPieceGrams(recipe);
  return Math.abs(grams - right) <= right * WRONG_PIECE_FROM;
}

export function isDoughRight(
  product: Pick<Product, "recipe">,
  { celsius, pieceGrams }: Pick<DoughRecord, "celsius" | "pieceGrams">,
): boolean {
  return isAccepted({ step: "dough", celsius }) && (pieceGrams === null || isPieceRight(product, pieceGrams));
}

export function doughRecordOf(
  records: readonly DoughRecord[],
  { productId, number }: Pick<DoughRecord, "productId" | "number">,
): DoughRecord | null {
  return records.find((record) => record.productId === productId && record.number === number) ?? null;
}

export function inOrderOf(work: readonly { productId: string }[], products: readonly Product[]): Product[] {
  const placeOf = ({ id }: Product) => {
    const place = work.findIndex(({ productId }) => productId === id);
    return place === -1 ? work.length : place;
  };
  return products.toSorted((a, b) => placeOf(a) - placeOf(b));
}

export function minutesNear(plannedAt: number, clock: string): number | null {
  const ofTheDay = minutesOfClock(clock);
  if (ofTheDay === null) return null;
  return ofTheDay + Math.round((plannedAt - ofTheDay) / MINUTES_PER_DAY) * MINUTES_PER_DAY;
}

function itemsInTheMixer({ items }: Recipe): Recipe["items"] {
  return items.filter(({ isTopping }) => !isTopping);
}

function rawPieceGrams(recipe: Recipe): number {
  return doughGramsPerUnit({ ...recipe, items: itemsInTheMixer(recipe) });
}
