import type { PanelEntries } from "@/components/side-panel/panel-draft";
import type { Ingredient } from "@/domain/catalog";
import type { CatalogChange } from "@/domain/catalog-change";
import type { Allergen } from "@/domain/plant";
import { allergensIn, ingredientFields, ingredientIn, isIngredientEdited, textOfAllergens } from "./ingredient-draft";
import { supplierFields, type SupplierDraft } from "./supplier-draft";

type IngredientChange = Required<Pick<CatalogChange, "ingredients" | "suppliers" | "allergens">>;

type TypedInThePanel = {
  now: PanelEntries;
  seen: PanelEntries;
  ingredient: Ingredient;
  supplier: SupplierDraft;
  savedAllergens: Allergen[] | null;
  answeredPriceCents: number | null;
};

export function ingredientChangeOf(typed: TypedInThePanel): IngredientChange {
  return { ingredients: ingredientsIn(typed), suppliers: suppliersIn(typed), allergens: allergenChangesIn(typed) };
}

function ingredientsIn({
  now,
  seen,
  ingredient,
  supplier: { supplier },
  answeredPriceCents,
}: TypedInThePanel): IngredientChange["ingredients"] {
  if (!isIngredientEdited(now) && supplier.id === ingredient.supplierId) return [];
  const edited = ingredientIn(now, ingredient);
  const isPriceNew = ingredientFields.packPrice in now.changes || edited.packGrams !== ingredient.packGrams;
  return [
    {
      before: {
        ...ingredientIn(seen, ingredient),
        supplierId: seen.texts[supplierFields.id] ?? ingredient.supplierId,
      },
      after: {
        ...edited,
        name: edited.name.trim(),
        supplierId: supplier.id,
        packPriceCents: answeredPriceCents ?? edited.packPriceCents,
        pricedOn: isPriceNew ? undefined : ingredient.pricedOn,
      },
    },
  ];
}

function suppliersIn({ now, seen, supplier: { supplier, saved } }: TypedInThePanel): IngredientChange["suppliers"] {
  const nameKey = supplierFields.name(supplier.id);
  const daysKey = supplierFields.days(supplier.id);
  if (saved && !(nameKey in now.texts) && !(daysKey in now.changes)) return [];
  const before = saved && {
    ...saved,
    name: seen.texts[nameKey] ?? saved.name,
    leadDays: seen.changes[daysKey] ?? saved.leadDays,
  };
  return [{ before, after: { ...supplier, name: supplier.name.trim() } }];
}

function allergenChangesIn({ now, seen, ingredient, savedAllergens }: TypedInThePanel): IngredientChange["allergens"] {
  const typed = now.texts[ingredientFields.allergens];
  if (typed === undefined) return [];
  const before = seen.texts[ingredientFields.allergens] ?? textOfAllergens(savedAllergens);
  return [{ ingredientId: ingredient.id, before: allergensIn(before), after: allergensIn(typed) }];
}
