import { addDays, coveredDeliveries, isSpecialDay, type IsoDate } from "./calendar";
import { findById, isBread, type Product } from "./catalog";
import type { PlannedDelivery } from "./planning";
import { totalUnits, type ProductionRun, type ProductQuantity } from "./production-run";
import { isSpecial, type SpecialOrder } from "./special-order";

const CLEAR_DIFFERENCE = 1.15;

export type BakeNight = {
  productionDate: IsoDate;
  deliveryDates: IsoDate[];
  units: number;
  regular: ProductQuantity[];
  booked: ProductQuantity[];
  deliveries: PlannedDelivery[];
  isAdjusted: boolean;
};

export type NightPlan = {
  run: ProductionRun;
  plannedDeliveries: readonly PlannedDelivery[];
  specialOrders: readonly SpecialOrder[];
  catalog: { products: Product[] };
};

export function bakeNights({ run, plannedDeliveries, specialOrders, catalog }: NightPlan): BakeNight[] {
  const laterDates = [...new Set(plannedDeliveries.map(({ productionDate }) => productionDate))];
  const regularOrders = run.orders.filter((order) => !isSpecial(order, specialOrders));
  return [
    {
      productionDate: run.productionDate,
      deliveryDates: coveredDeliveries(run.productionDate),
      units: totalUnits(regularOrders.filter((order) => isOfBread(order, catalog.products))),
      regular: regularOrders,
      booked: run.orders.filter((order) => isSpecial(order, specialOrders)),
      deliveries: [],
      isAdjusted: false,
    },
    ...laterDates.map((productionDate) => {
      const deliveries = plannedDeliveries.filter((delivery) => delivery.productionDate === productionDate);
      const deliveryDates = deliveries.map(({ deliveryDate }) => deliveryDate);
      const quantities = deliveries.flatMap((delivery) => delivery.quantities);
      return {
        productionDate,
        deliveryDates,
        units: totalUnits(quantities),
        regular: quantities,
        booked: specialOrders
          .filter(({ deliveryDate }) => deliveryDates.includes(deliveryDate))
          .flatMap(({ items }) => items),
        deliveries,
        isAdjusted: quantities.some(({ units, suggestedUnits }) => units !== suggestedUnits),
      };
    }),
  ];
}

export function madeBesidesTheBread({ regular, booked }: BakeNight, products: readonly Product[]): ProductQuantity[] {
  return [...regular.filter((quantity) => !isOfBread(quantity, products)), ...booked];
}

function isOfBread({ productId }: ProductQuantity, products: readonly Product[]): boolean {
  return isBread(findById(products, productId));
}

export function needsCheck({ deliveryDate, quantities }: PlannedDelivery): boolean {
  return isSpecialDay(deliveryDate) && !quantities.every(({ isAdjusted }) => isAdjusted);
}

export function datesWithoutProduction(nights: readonly BakeNight[]): IsoDate[] {
  const productionDates = nights.map(({ productionDate }) => productionDate);
  const [first] = productionDates;
  const last = productionDates.at(-1);
  if (!first || !last) return [];
  const idle: IsoDate[] = [];
  for (let date = first; date < last; date = addDays(date, 1)) {
    if (!productionDates.includes(date)) idle.push(date);
  }
  return idle;
}

export function heaviestNight(nights: readonly BakeNight[]): BakeNight | null {
  const [heaviest, ...others] = nights.toSorted((a, b) => b.units - a.units);
  const lightest = others.at(-1);
  if (!heaviest || !lightest || heaviest.units === 0) return null;
  return heaviest.units >= lightest.units * CLEAR_DIFFERENCE ? heaviest : null;
}
