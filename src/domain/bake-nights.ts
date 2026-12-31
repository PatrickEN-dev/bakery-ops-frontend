import { addDays, coveredDeliveries, isSpecialDay, type IsoDate } from "./calendar";
import { isBread, isOfBread, type Product } from "./catalog";
import type { PlannedDelivery } from "./planning";
import { totalUnits, unitsOf, type Order, type ProductionRun, type ProductQuantity } from "./production-run";
import { isSpecial, unitsOrderedAhead, type SpecialOrder } from "./special-order";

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
  const deliveriesOfTheNight = coveredDeliveries(run.productionDate);
  const isBooked = (order: Order) => isSpecial(order, specialOrders);
  const orderedAhead = (order: Order) => unitsOrderedAhead(order, deliveriesOfTheNight, specialOrders);
  const regularOrders = run.orders.filter((order) => !isBooked(order));
  const regularTonight = regularOrders.map((order) => ({ ...order, units: order.units - orderedAhead(order) }));
  const replacingTonight = regularOrders
    .map((order) => ({ ...order, units: orderedAhead(order) }))
    .filter(({ units }) => units > 0);
  return [
    {
      productionDate: run.productionDate,
      deliveryDates: deliveriesOfTheNight,
      units: totalUnits(regularTonight.filter((quantity) => isOfBread(quantity, catalog.products))),
      regular: regularTonight,
      booked: [...run.orders.filter(isBooked), ...replacingTonight],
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

export function breadsOfNights(nights: readonly BakeNight[], products: readonly Product[]): ProductQuantity[] {
  const quantities = nights.flatMap(({ regular, booked }) => [...regular, ...booked]);
  return products
    .filter(isBread)
    .map(({ id: productId }) => ({ productId, units: unitsOf(quantities, productId) }))
    .filter(({ units }) => units > 0)
    .toSorted((a, b) => b.units - a.units);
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
