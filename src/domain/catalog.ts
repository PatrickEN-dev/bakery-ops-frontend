import type { IsoDate } from "./calendar";

export type Supplier = { id: string; name: string; leadDays: number };

export const MAX_LEAD_DAYS = 10;

export const PACK_KINDS = ["sack", "box", "pail", "pack"] as const;

export type PackKind = (typeof PACK_KINDS)[number];

export type Ingredient = {
  id: string;
  name: string;
  supplierId: string;
  packKind: PackKind;
  packGrams: number;
  packPriceCents: number;
  pricedOn?: IsoDate;
  shelfLifeDays?: number;
};

type RecipeItem = { ingredientId: string; grams: number; isTopping?: boolean };

export type Recipe = {
  yieldUnits: number;
  waterGrams: number;
  mixingMinutes?: number;
  items: RecipeItem[];
};

export const PRODUCT_KINDS = ["bread", "pizza", "savory", "sweet"] as const;

export type ProductKind = (typeof PRODUCT_KINDS)[number];

export type Product = {
  id: string;
  name: string;
  kind: ProductKind;
  bakedGrams: number;
  salePriceCents: number;
  orderStep: number;
  recipe: Recipe;
};

export const NEW_PRODUCT_ORDER_STEPS: Record<ProductKind, number> = { bread: 10, pizza: 5, savory: 50, sweet: 50 };

export function usesIngredient({ recipe }: Pick<Product, "recipe">, ingredientId: string): boolean {
  return recipe.items.some((item) => item.ingredientId === ingredientId);
}

export const REGULAR_SEGMENTS = ["supermarket", "institution", "restaurant", "hospitality"] as const;

export type RegularSegment = (typeof REGULAR_SEGMENTS)[number];

export type CustomerSegment = RegularSegment | "special-order";

export type Customer = {
  id: string;
  name: string;
  shortName: string;
  segment: CustomerSegment;
  address?: string;
};

export type Catalog = {
  suppliers: Supplier[];
  ingredients: Ingredient[];
  products: Product[];
  customers: Customer[];
};

export function isBread({ kind }: Product): boolean {
  return kind === "bread";
}

export function isOfBread({ productId }: { productId: string }, products: readonly Product[]): boolean {
  return isBread(findById(products, productId));
}

export function isRegular({ segment }: Customer): boolean {
  return segment !== "special-order";
}

export function findById<Item extends { id: string }>(items: readonly Item[], id: string): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Unknown id: ${id}`);
  return item;
}
