import { findById, isBread, type Catalog, type Ingredient, type Product } from "../catalog";
import type { DataTarget } from "../data-change";
import { CENTS_PER_REAL, GRAMS_PER_KILOGRAM } from "../units";
import type { WrittenValue } from "./sheet";
import { sizeInGrams, type UnitName } from "./words";

export type LeftOutReason =
  | "unknown-name"
  | "missing-name"
  | "refused-name"
  | "not-a-number"
  | "merged-number"
  | "not-whole"
  | "out-of-range"
  | "unknown-unit"
  | "no-plan"
  | "other-pack"
  | "unreadable-date"
  | "other-bake"
  | "other-week"
  | "other-count"
  | "partial-run"
  | "not-delivered"
  | "already-answered"
  | "more-than-delivered"
  | "incomplete-answer"
  | "locked"
  | "refused-value"
  | "kept-value"
  | "repeated"
  | "conflict";

export type Failure = { failure: LeftOutReason; detail: WrittenValue };

export type Unit = { name: UnitName | "unknown" | null; grams: number | null };

export type Amount = { amount: number; unit: Unit };

const FACTOR_BY_UNIT = { count: 1, dozen: 12, hundred: 100, thousand: 1_000 } as const;
const FLOATING_POINT_DIGITS = 6;

export function storedValue(
  target: DataTarget,
  { amount, unit }: Amount,
  nameText: string,
  { products, ingredients }: Pick<Catalog, "products" | "ingredients">,
): number | Failure {
  switch (target.kind) {
    case "orders":
    case "sales":
      return wholeUnits(amount, unit, findById(products, target.productId));
    case "plan":
      return plannedUnits(amount, unit, findById(products, target.productId));
    case "stock":
      return balanceGrams(amount, unit, findById(ingredients, target.ingredientId), nameText);
    case "pack-prices":
      return packPriceCents(amount, unit, findById(ingredients, target.ingredientId), nameText);
    case "sale-prices":
      return salePriceCents(amount, unit, findById(products, target.productId));
  }
}

function plannedUnits(amount: number, unit: Unit, product: Product): number | Failure {
  return isBread(product) ? wholeUnits(amount, unit, product) : { failure: "no-plan", detail: product.name };
}

function wholeUnits(amount: number, { name }: Unit, product: Product): number | Failure {
  if (name === "pack" || name === "unknown") return { failure: "unknown-unit", detail: amount };
  const factor =
    name === "kilogram"
      ? GRAMS_PER_KILOGRAM / product.bakedGrams
      : name === "gram"
        ? 1 / product.bakedGrams
        : FACTOR_BY_UNIT[name ?? "count"];
  const units = Number((amount * factor).toFixed(FLOATING_POINT_DIGITS));
  return Number.isInteger(units) ? units : { failure: "not-whole", detail: amount };
}

function balanceGrams(
  amount: number,
  { name, grams }: Unit,
  ingredient: Ingredient,
  nameText: string,
): number | Failure {
  const factor =
    name === "kilogram"
      ? GRAMS_PER_KILOGRAM
      : name === "gram"
        ? 1
        : name === "pack"
          ? (grams ?? sizeInGrams(nameText) ?? ingredient.packGrams)
          : null;
  if (factor === null) return { failure: "unknown-unit", detail: amount };
  return Math.round(amount * factor);
}

function packPriceCents(
  amount: number,
  { name, grams }: Unit,
  ingredient: Ingredient,
  nameText: string,
): number | Failure {
  const packKilograms = ingredient.packGrams / GRAMS_PER_KILOGRAM;
  if (name === "kilogram") return Math.round(amount * CENTS_PER_REAL * packKilograms);
  const size = grams ?? sizeInGrams(nameText);
  if (size !== null && size !== ingredient.packGrams) return { failure: "other-pack", detail: nameText };
  const isPack = name === null || name === "pack" || name === "count";
  return isPack ? Math.round(amount * CENTS_PER_REAL) : { failure: "unknown-unit", detail: amount };
}

function salePriceCents(amount: number, { name }: Unit, product: Product): number | Failure {
  if (name === "pack" || name === "gram" || name === "unknown") return { failure: "unknown-unit", detail: amount };
  const price =
    name === "kilogram" ? (amount * product.bakedGrams) / GRAMS_PER_KILOGRAM : amount / FACTOR_BY_UNIT[name ?? "count"];
  return Math.round(price * CENTS_PER_REAL);
}
