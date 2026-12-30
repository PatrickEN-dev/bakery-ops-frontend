export type Supplier = { id: string; name: string };

export type PackKind = "sack" | "box" | "pail" | "pack";

export type Ingredient = {
  id: string;
  name: string;
  supplierId: string;
  packKind: PackKind;
  packGrams: number;
  packPriceCents: number;
};

type RecipeItem = { ingredientId: string; grams: number };

export type Recipe = {
  yieldUnits: number;
  waterGrams: number;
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

export type CustomerSegment = "supermarket" | "institution" | "restaurant" | "hospitality";

export type Customer = {
  id: string;
  name: string;
  shortName: string;
  segment: CustomerSegment;
};

export type Catalog = {
  suppliers: Supplier[];
  ingredients: Ingredient[];
  products: Product[];
  customers: Customer[];
};

export function findById<Item extends { id: string }>(items: readonly Item[], id: string): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Unknown id: ${id}`);
  return item;
}
