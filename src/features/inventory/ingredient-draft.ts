import type { PanelEntries } from "@/components/side-panel/panel-draft";
import { PACK_KINDS, type Ingredient } from "@/domain/catalog";
import { ALLERGENS, type Allergen } from "@/domain/plant";

const NO_ALLERGEN = "none";

export const ingredientFields = {
  name: "name",
  packKind: "pack-kind",
  packWeight: "pack-weight",
  packPrice: "pack-price",
  allergens: "allergens",
} as const;

export function ingredientIn({ changes, texts }: PanelEntries, saved: Ingredient): Ingredient {
  return {
    ...saved,
    name: texts[ingredientFields.name] ?? saved.name,
    packKind: PACK_KINDS.find((kind) => kind === texts[ingredientFields.packKind]) ?? saved.packKind,
    packGrams: changes[ingredientFields.packWeight] ?? saved.packGrams,
    packPriceCents: changes[ingredientFields.packPrice] ?? saved.packPriceCents,
  };
}

export function isIngredientEdited({ changes, texts }: PanelEntries): boolean {
  const { name, packKind, packWeight, packPrice } = ingredientFields;
  return name in texts || packKind in texts || packWeight in changes || packPrice in changes;
}

export function textOfAllergens(marked: readonly Allergen[] | null): string {
  if (marked === null) return "";
  return marked.length > 0 ? marked.join() : NO_ALLERGEN;
}

export function allergensIn(text: string): Allergen[] | null {
  return text === "" ? null : ALLERGENS.filter((allergen) => text.split(",").includes(allergen));
}
