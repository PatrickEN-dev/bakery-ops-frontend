import { findById, type Catalog, type Ingredient, type Product, type Supplier } from "@/domain/catalog";
import {
  problemOfIngredient,
  problemOfProduct,
  problemOfSupplier,
  type IngredientProblem,
  type ProductProblem,
} from "@/domain/catalog-problems";
import type { Localization } from "@/i18n/localization";
import { productFields } from "./product-draft";

type MissingField = { text: string; field: string };

export const ADD_INGREDIENT = "add-ingredient";

const PRODUCT_FIELDS: Record<Exclude<ProductProblem["kind"], "no-name" | "name-taken" | "no-amount">, string> = {
  "no-ingredient": ADD_INGREDIENT,
  "no-yield": productFields.yieldUnits,
  "no-weight": productFields.bakedGrams,
  "no-price": productFields.salePrice,
};

const INGREDIENT_FIELDS: Record<IngredientProblem, "name" | "weight" | "price"> = {
  "no-name": "name",
  "name-taken": "name",
  "no-weight": "weight",
  "no-price": "price",
};

export function newItemField(id: string, field: "name" | "weight" | "price" | "days"): string {
  return `${id}/${field}`;
}

export function describeMissingField(
  { messages }: Localization,
  product: Product,
  newIngredients: readonly Ingredient[],
  newSuppliers: readonly Supplier[],
  { products, ingredients, suppliers }: Pick<Catalog, "products" | "ingredients" | "suppliers">,
): MissingField | null {
  const text = messages.products;
  const allIngredients = [...ingredients, ...newIngredients];
  const problem = problemOfProduct(product, namesOfOthers(products, product.id));
  if (problem?.kind === "no-name" || problem?.kind === "name-taken") {
    return { text: text.problems[problem.kind], field: productFields.name };
  }
  for (const ingredient of newIngredients) {
    const missing = problemOfIngredient(ingredient, namesOfOthers(allIngredients, ingredient.id));
    const newSupplier = newSuppliers.find(({ id }) => id === ingredient.supplierId);
    const supplierProblem = newSupplier && problemOfSupplier(newSupplier, [...suppliers, ...newSuppliers]);
    if (supplierProblem && missing !== "no-name" && missing !== "name-taken") {
      const field = newItemField(newSupplier.id, supplierProblem === "no-days" ? "days" : "name");
      return { text: messages.supplierForm.problems[supplierProblem], field };
    }
    if (missing) {
      return {
        text: text.ingredientProblems[missing],
        field: newItemField(ingredient.id, INGREDIENT_FIELDS[missing]),
      };
    }
  }
  if (!problem) return null;
  if (problem.kind === "no-amount") {
    const { id, name } = findById(allIngredients, problem.ingredientId);
    return { text: text.noAmount(name), field: productFields.amount(id) };
  }
  return { text: text.problems[problem.kind], field: PRODUCT_FIELDS[problem.kind] };
}

function namesOfOthers(items: readonly { id: string; name: string }[], id: string): string[] {
  return items.filter((item) => item.id !== id).map(({ name }) => name);
}
