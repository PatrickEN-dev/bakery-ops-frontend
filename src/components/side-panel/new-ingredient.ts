import { PACK_KINDS, type Ingredient, type Supplier } from "@/domain/catalog";
import type { CatalogChange } from "@/domain/catalog-change";
import type { Allergen } from "@/domain/plant";

export type NewIngredient = Ingredient & { allergens?: Allergen[] };

export function blankIngredient(suppliers: readonly Supplier[]): NewIngredient {
  return {
    id: crypto.randomUUID(),
    name: "",
    supplierId: suppliers[0]?.id ?? "",
    packKind: PACK_KINDS[0],
    packGrams: 0,
    packPriceCents: 0,
  };
}

export function creationOf(newIngredients: readonly NewIngredient[]): Pick<CatalogChange, "ingredients" | "allergens"> {
  const created = newIngredients.map(({ allergens, ...ingredient }) => ({ allergens, ingredient }));
  return {
    ingredients: created.map(({ ingredient }) => ({
      before: null,
      after: { ...ingredient, name: ingredient.name.trim() },
    })),
    allergens: created.flatMap(({ allergens, ingredient }) =>
      allergens ? [{ ingredientId: ingredient.id, before: null, after: allergens }] : [],
    ),
  };
}
