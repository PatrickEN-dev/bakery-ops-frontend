import { addDays, coveredDeliveries, previousProductionDate, weekdayOf, type IsoDate } from "@/domain/calendar";
import type { Catalog, Customer, CustomerSegment } from "@/domain/catalog";
import { recipeCost } from "@/domain/costing";
import type { CustomerSale, DeliveryRecord } from "@/domain/history";
import type { Order } from "@/domain/production-run";
import { pseudoRandomBetween } from "./pseudo-random";

const HISTORY_DAYS = 56;
const DAYS_SINCE_OVEN_FAILURE = 10;
const DEFAULT_ROUNDING = 10;

const ROUNDING_BY_PRODUCT: Record<string, number> = { "french-roll": 50, "white-loaf": 2 };

const USUAL_ORDERS: Record<string, Record<string, number>> = {
  arco: {
    "french-roll": 1_800,
    "hot-dog-bun": 240,
    "brioche-bun": 120,
    "white-loaf": 60,
    "sweet-bun": 200,
    "cheese-bread": 150,
  },
  lua: { "french-roll": 900, "hot-dog-bun": 120, "brioche-bun": 60, "white-loaf": 40, "sweet-bun": 120 },
  campo: { "french-roll": 350, "white-loaf": 12, "sweet-bun": 150 },
  usina: { "french-roll": 300, "hot-dog-bun": 150, "cheese-bread": 100 },
  trilho: { "mini-french-roll": 250, ciabatta: 120 },
  cometa: { "hot-dog-bun": 60, "brioche-bun": 280 },
  farol: {
    "french-roll": 100,
    "mini-french-roll": 300,
    "white-loaf": 10,
    ciabatta: 60,
    "sweet-bun": 50,
    "cheese-bread": 150,
  },
  relogio: {
    "french-roll": 50,
    "white-loaf": 4,
    ciabatta: 50,
    "sweet-bun": 40,
    "cheese-bread": 120,
  },
};

const DEMAND_BY_WEEKDAY: Record<CustomerSegment, readonly number[]> = {
  supermarket: [1.1, 0.85, 0.8, 0.85, 1, 1.15, 1.25],
  institution: [0.7, 1, 1, 1, 1, 1, 0.7],
  restaurant: [1.25, 0.6, 0.7, 0.8, 1, 1.25, 1.4],
  hospitality: [1.15, 0.8, 0.8, 0.85, 1, 1.1, 1.25],
};

const UNSOLD_RATE: Record<CustomerSegment, readonly [number, number]> = {
  supermarket: [0.02, 0.06],
  institution: [0, 0.01],
  restaurant: [0, 0.03],
  hospitality: [0.01, 0.05],
};

function orderedUnits(customer: Customer, productId: string, deliveryDate: IsoDate): number {
  const usualUnits = USUAL_ORDERS[customer.id]?.[productId] ?? 0;
  const weekdayFactor = DEMAND_BY_WEEKDAY[customer.segment][weekdayOf(deliveryDate)] ?? 1;
  const daysSinceMonday = (weekdayOf(deliveryDate) + 6) % 7;
  const weekKey = `week/${addDays(deliveryDate, -daysSinceMonday)}/${customer.segment}`;
  const weekFactor = pseudoRandomBetween(weekKey, 0.92, 1.08);
  const variation = pseudoRandomBetween(`${deliveryDate}/${customer.id}/${productId}`, 0.93, 1.07);
  const rounding = ROUNDING_BY_PRODUCT[productId] ?? DEFAULT_ROUNDING;
  return Math.round((usualUnits * weekdayFactor * weekFactor * variation) / rounding) * rounding;
}

export function buildRunOrders(productionDate: IsoDate, catalog: Catalog): Order[] {
  const deliveryDates = coveredDeliveries(productionDate);
  return catalog.products.flatMap(({ id: productId }) =>
    catalog.customers.map((customer) => {
      const units = deliveryDates.reduce(
        (total, date) => total + orderedUnits(customer, productId, date),
        0,
      );
      return { customerId: customer.id, productId, units, originalUnits: units };
    }),
  );
}

export function buildDeliveryRecords(
  deliveryDate: IsoDate,
  catalog: Catalog,
  hadOvenFailure = false,
): DeliveryRecord[] {
  return catalog.products.map((product) => {
    const sales = catalog.customers.flatMap((customer): CustomerSale[] => {
      const dispatchedUnits = orderedUnits(customer, product.id, deliveryDate);
      if (dispatchedUnits === 0) return [];
      const [minimum, maximum] = UNSOLD_RATE[customer.segment];
      const unsoldKey = `unsold/${deliveryDate}/${customer.id}/${product.id}`;
      const unsoldUnits = Math.round(dispatchedUnits * pseudoRandomBetween(unsoldKey, minimum, maximum));
      return [{ customerId: customer.id, dispatchedUnits, soldUnits: dispatchedUnits - unsoldUnits }];
    });
    const totalDispatched = sales.reduce((total, sale) => total + sale.dispatchedUnits, 0);
    const lossKey = `loss/${deliveryDate}/${product.id}`;
    const lossRate = hadOvenFailure
      ? pseudoRandomBetween(lossKey, 0.08, 0.12)
      : pseudoRandomBetween(lossKey, 0.012, 0.042);
    return {
      deliveryDate,
      productId: product.id,
      producedUnits: totalDispatched + Math.round(totalDispatched * lossRate),
      unitCostCents: recipeCost(product, catalog.ingredients).unitCostCents,
      salePriceCents: product.salePriceCents,
      sales,
    };
  });
}

export function buildHistory(productionDate: IsoDate, catalog: Catalog): DeliveryRecord[] {
  const lastDeliveryDate = previousProductionDate(productionDate);
  return Array.from({ length: HISTORY_DAYS }, (_, index) => HISTORY_DAYS - 1 - index).flatMap((daysAgo) =>
    buildDeliveryRecords(addDays(lastDeliveryDate, -daysAgo), catalog, daysAgo === DAYS_SINCE_OVEN_FAILURE),
  );
}
