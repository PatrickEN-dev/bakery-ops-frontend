import type { Customer, Ingredient, Product, Supplier } from "./catalog";
import { normalizeText } from "./spreadsheet/words";

export const MAX_ITEM_NAME_LENGTH = 40;
export const MAX_ADDRESS_LENGTH = 80;

export type NameProblem = "no-name" | "name-taken";

export type ProductProblem =
  | { kind: NameProblem | "no-ingredient" | "no-yield" | "no-weight" | "no-price" }
  | { kind: "no-amount"; ingredientId: string };

export type SupplierProblem = NameProblem | "no-days";

export type IngredientProblem = NameProblem | "no-weight" | "no-price";

export function problemOfProduct(product: Product, otherNames: readonly string[]): ProductProblem | null {
  const { items, yieldUnits } = product.recipe;
  const nameProblem = problemOfName(product.name, otherNames);
  if (nameProblem) return { kind: nameProblem };
  if (items.length === 0) return { kind: "no-ingredient" };
  const withoutAmount = items.find(({ grams }) => grams <= 0);
  if (withoutAmount) return { kind: "no-amount", ingredientId: withoutAmount.ingredientId };
  if (yieldUnits <= 0) return { kind: "no-yield" };
  if (product.bakedGrams <= 0) return { kind: "no-weight" };
  return product.salePriceCents <= 0 ? { kind: "no-price" } : null;
}

export function problemOfIngredient(ingredient: Ingredient, otherNames: readonly string[]): IngredientProblem | null {
  const nameProblem = problemOfName(ingredient.name, otherNames);
  if (nameProblem) return nameProblem;
  if (ingredient.packGrams <= 0) return "no-weight";
  return ingredient.packPriceCents <= 0 ? "no-price" : null;
}

export function problemOfSupplier(supplier: Supplier, suppliers: readonly Supplier[]): SupplierProblem | null {
  const others = suppliers.filter(({ id }) => id !== supplier.id).map(({ name }) => name);
  return problemOfName(supplier.name, others) ?? (supplier.leadDays <= 0 ? "no-days" : null);
}

export function problemOfCustomer(
  { id, name }: Pick<Customer, "id" | "name">,
  customers: readonly Customer[],
): NameProblem | null {
  return problemOfName(name, namesOfOtherCustomers(id, customers));
}

export function customerNamed(name: string, customers: readonly Customer[]): Customer | undefined {
  const typed = normalizeText(name);
  return customers.find((customer) => [customer.name, customer.shortName].some((own) => normalizeText(own) === typed));
}

export function namesOfOtherCustomers(customerId: string, customers: readonly Customer[]): string[] {
  return customers.filter(({ id }) => id !== customerId).flatMap(({ name, shortName }) => [name, shortName]);
}

function problemOfName(name: string, otherNames: readonly string[]): NameProblem | null {
  const own = normalizeText(name);
  if (own === "") return "no-name";
  return otherNames.some((other) => normalizeText(other) === own) ? "name-taken" : null;
}
