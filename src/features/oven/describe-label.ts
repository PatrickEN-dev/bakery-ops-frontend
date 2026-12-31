import type { IsoDate } from "@/domain/calendar";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import { lotOf } from "@/domain/oven-program";
import { allergensOf, bestBefore, type Plant } from "@/domain/plant";
import type { Localization } from "@/i18n/localization";

export type LabelledCart = {
  cartNumber: number;
  product: Product;
  productionDate: IsoDate;
  ingredients: Catalog["ingredients"];
  plant: Plant;
};

export function describeLabel(
  { messages, format }: Localization,
  { cartNumber, product, productionDate, ingredients, plant }: LabelledCart,
): { lot: string; lines: string[] } {
  const text = messages.shopFloor.oven;
  const { contains, unknownIngredientIds } = allergensOf(plant, product);
  const unknown = unknownIngredientIds.map((id) => findById(ingredients, id).name);
  const lastDay = bestBefore(plant, product, productionDate);
  const isOfThisYear = lastDay.slice(0, 4) === productionDate.slice(0, 4);
  return {
    lot: text.lot(lotOf(productionDate, cartNumber)),
    lines: [
      text.madeOn(format.dayAndMonth(productionDate)),
      text.bestBefore(isOfThisYear ? format.dayAndMonth(lastDay) : format.dateWithYear(lastDay)),
      ...(contains.length > 0 ? [text.contains(format.list(contains.map((id) => text.allergens[id])))] : []),
      ...(unknown.length > 0 ? [text.checkAllergens(format.list(unknown))] : []),
      ...(contains.length === 0 && unknown.length === 0 ? [text.containsNone] : []),
    ],
  };
}
