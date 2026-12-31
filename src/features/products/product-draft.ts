import type { PanelEntries, PanelValues } from "@/components/side-panel/panel-draft";
import { NEW_PRODUCT_ORDER_STEPS, PRODUCT_KINDS, type Product } from "@/domain/catalog";

const AMOUNT = "amount/";

export const productFields = {
  name: "name",
  kind: "kind",
  salePrice: "sale-price",
  yieldUnits: "yield",
  bakedGrams: "unit-weight",
  water: "water",
  mixing: "mixing",
  shelfLife: "shelf-life",
  amount: (ingredientId: string) => `${AMOUNT}${ingredientId}`,
} as const;

export const BLANK_PRODUCT: Product = {
  id: "new",
  name: "",
  kind: "bread",
  bakedGrams: 0,
  salePriceCents: 0,
  orderStep: NEW_PRODUCT_ORDER_STEPS.bread,
  recipe: { yieldUnits: 0, waterGrams: 0, items: [] },
};

export function entriesOf({ name, kind, salePriceCents, bakedGrams, recipe }: Product): PanelEntries {
  return {
    texts: { [productFields.name]: name, [productFields.kind]: kind },
    changes: {
      [productFields.salePrice]: salePriceCents,
      [productFields.yieldUnits]: recipe.yieldUnits,
      [productFields.bakedGrams]: bakedGrams,
      [productFields.water]: recipe.waterGrams,
      [productFields.mixing]: recipe.mixingMinutes ?? 0,
      ...Object.fromEntries(recipe.items.map(({ ingredientId, grams }) => [productFields.amount(ingredientId), grams])),
    },
  };
}

export function changesRecipe(changes: PanelValues): boolean {
  const { yieldUnits, water, mixing } = productFields;
  return Object.keys(changes).some(
    (key) => [yieldUnits, water, mixing].some((one) => one === key) || key.startsWith(AMOUNT),
  );
}

export function withEntries(product: Product, { changes, texts }: PanelEntries): Product {
  const { recipe } = product;
  const amounts = new Map<string, number | null>([
    ...recipe.items.map(({ ingredientId, grams }) => [productFields.amount(ingredientId), grams] as const),
    ...Object.entries(changes).filter(([key]) => key.startsWith(AMOUNT)),
  ]);
  const mixingMinutes = changes[productFields.mixing] ?? recipe.mixingMinutes ?? 0;
  const kind = PRODUCT_KINDS.find((one) => one === texts[productFields.kind]) ?? product.kind;
  return {
    ...product,
    name: (texts[productFields.name] ?? product.name).trim(),
    kind,
    orderStep: kind === product.kind ? product.orderStep : NEW_PRODUCT_ORDER_STEPS[kind],
    salePriceCents: changes[productFields.salePrice] ?? product.salePriceCents,
    bakedGrams: changes[productFields.bakedGrams] ?? product.bakedGrams,
    recipe: {
      yieldUnits: changes[productFields.yieldUnits] ?? recipe.yieldUnits,
      waterGrams: changes[productFields.water] ?? recipe.waterGrams,
      ...(mixingMinutes > 0 && { mixingMinutes }),
      items: Array.from(amounts).flatMap(([key, grams]) => {
        if (grams === null) return [];
        const ingredientId = key.slice(AMOUNT.length);
        const isTopping = recipe.items.some((item) => item.ingredientId === ingredientId && item.isTopping);
        return { ingredientId, grams, ...(isTopping && { isTopping }) };
      }),
    },
  };
}
