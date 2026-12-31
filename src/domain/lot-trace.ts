import { breadMadeWith, shippedLines, type BreadMade, type SearchedNight } from "./bread-lot";
import type { IsoDate } from "./calendar";
import { findById, usesIngredient, type Catalog } from "./catalog";
import { catalogOfNight, type ProductionRun, type ProductQuantity } from "./production-run";
import type { Lot } from "./stock";

type CustomerOfLot = { id: string; name?: string; quantities: ProductQuantity[] };

type TracedNight = {
  productionDate: IsoDate;
  grams: number;
  isDelivered: boolean;
  breads: BreadMade[];
  customers: CustomerOfLot[];
};

type Receiver = CustomerOfLot & { productionDates: IsoDate[] };

type RecipesAndPacks = Pick<Catalog, "products" | "ingredients">;

export function lotsInBread(
  productId: string,
  run: ProductionRun,
  lots: readonly Lot[],
  catalog: RecipesAndPacks,
): Lot[] {
  const product = findById(catalogOfNight(run, catalog).products, productId);
  const positionOf = ({ ingredientId }: Lot) =>
    product.recipe.items.findIndex((item) => item.ingredientId === ingredientId);
  return lots
    .filter(({ uses }) => uses.some(({ productionDate }) => productionDate === run.productionDate))
    .filter(({ ingredientId }) => usesIngredient(product, ingredientId))
    .toSorted((a, b) => positionOf(a) - positionOf(b));
}

export function traceLot(
  { ingredientId, uses }: Lot,
  nights: readonly SearchedNight[],
  catalog: RecipesAndPacks,
): TracedNight[] {
  return uses
    .map(({ productionDate, grams }): TracedNight => {
      const night = nights.find(({ run }) => run.productionDate === productionDate);
      if (!night) return { productionDate, grams, isDelivered: true, breads: [], customers: [] };
      const breads = breadMadeWith(ingredientId, night, catalog);
      const received = shippedLines(night).filter((line) =>
        breads.some(({ productId }) => productId === line.productId),
      );
      return {
        productionDate,
        grams,
        isDelivered: night.run.stage === "dispatched",
        breads,
        customers: [...Map.groupBy(received, ({ customerId }) => customerId)].map(([id, quantities]) => ({
          id,
          name: night.specialOrders.find((order) => order.id === id)?.customerName,
          quantities,
        })),
      };
    })
    .toReversed();
}

export function receiversOf(nights: readonly TracedNight[]): Receiver[] {
  const received = nights.flatMap(({ productionDate, customers }) =>
    customers.map((customer) => ({ ...customer, productionDate })),
  );
  return [...Map.groupBy(received, ({ id }) => id)]
    .map(([id, own]) => ({
      id,
      name: own.at(-1)?.name,
      quantities: own.flatMap(({ quantities }) => quantities),
      productionDates: own.map(({ productionDate }) => productionDate),
    }))
    .toSorted((a, b) => b.productionDates.length - a.productionDates.length);
}
