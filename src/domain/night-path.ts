import { findById, type Catalog } from "./catalog";
import { ingredientCostCents } from "./costing";
import {
  gramsOf,
  pickingList,
  summarizeRunLosses,
  totalGrams,
  type IngredientQuantity,
  type IngredientUse,
  type ProductionRun,
  type ProductQuantity,
} from "./production-run";
import { toWholeReais } from "./units";

const LARGE_RATE = 0.02;

type ProducedRun = Extract<ProductionRun, { stage: "produced" | "dispatched" }>;

export type ClosedRun = Extract<ProductionRun, { stage: "dispatched" }>;

export type RecipeDifference = {
  costliest: IngredientUse;
  others: IngredientUse[];
  costCents: number;
  isLarge: boolean;
};

type NightPath = {
  pickedGrams: number;
  pickedCents: number;
  above: RecipeDifference | null;
  below: RecipeDifference | null;
  madeCents: number;
  leftUnits: number;
  leftCents: number;
  shippedCents: number;
};

export function compareWithRecipes(
  picked: readonly IngredientQuantity[],
  produced: readonly ProductQuantity[],
  catalog: Pick<Catalog, "products" | "ingredients">,
): Pick<ProducedRun, "pickedCostCents" | "extraUse"> {
  const asked = pickingList(produced, catalog);
  const withCost = ({ ingredientId, grams }: IngredientQuantity): IngredientUse => ({
    ingredientId,
    grams,
    costCents: Math.round(ingredientCostCents(findById(catalog.ingredients, ingredientId), grams)),
  });
  return {
    pickedCostCents: totalCostCents(picked.map(withCost)),
    extraUse: picked
      .map(({ ingredientId, grams }) => ({ ingredientId, grams: grams - gramsOf(asked, ingredientId) }))
      .filter(({ grams }) => grams !== 0)
      .map(withCost),
  };
}

export function nightYield({ picked, extraUse }: Pick<ProducedRun, "picked" | "extraUse">): number | null {
  const pickedGrams = totalGrams(picked);
  return pickedGrams > 0 ? (pickedGrams - totalGrams(extraUse)) / pickedGrams : null;
}

export function nightPath({ picked, produced, dispatched, pickedCostCents, extraUse }: ClosedRun): NightPath {
  const askedCostCents = pickedCostCents - totalCostCents(extraUse);
  const above = differenceFrom(extraUse, askedCostCents);
  const below = differenceFrom(extraUse.map(opposite), askedCostCents);
  const { lostUnits: leftUnits, lossCents: leftCents } = summarizeRunLosses(produced, dispatched);
  const pickedCents = toWholeReais(pickedCostCents);
  const madeCents = pickedCents - toWholeReais(above?.costCents ?? 0) + toWholeReais(below?.costCents ?? 0);
  return {
    pickedGrams: totalGrams(picked),
    pickedCents,
    above,
    below,
    madeCents,
    leftUnits,
    leftCents,
    shippedCents: madeCents - toWholeReais(leftCents),
  };
}

function differenceFrom(uses: readonly IngredientUse[], askedCostCents: number): RecipeDifference | null {
  const [costliest, ...others] = uses
    .filter(({ grams }) => grams > 0)
    .toSorted((a, b) => b.costCents - a.costCents || b.grams - a.grams);
  if (!costliest) return null;
  const costCents = totalCostCents([costliest, ...others]);
  return { costliest, others, costCents, isLarge: costCents / askedCostCents >= LARGE_RATE };
}

function opposite({ ingredientId, grams, costCents }: IngredientUse): IngredientUse {
  return { ingredientId, grams: -grams, costCents: -costCents };
}

function totalCostCents(uses: readonly IngredientUse[]): number {
  return uses.reduce((total, { costCents }) => total + costCents, 0);
}
