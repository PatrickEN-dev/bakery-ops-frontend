export type Supplier = { id: string; name: string; leadDays: number };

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

export type Product = {
  id: string;
  name: string;
  bakedGrams: number;
  salePriceCents: number;
  orderStep: number;
  recipe: Recipe;
};

export function usesIngredient({ recipe }: Product, ingredientId: string): boolean {
  return recipe.items.some((item) => item.ingredientId === ingredientId);
}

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
