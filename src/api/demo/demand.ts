import {
  addDays,
  coveredDeliveries,
  isCityClosed,
  isHoliday,
  previousProductionDate,
  SUNDAY,
  weekdayOf,
  type IsoDate,
} from "@/domain/calendar";
import type { Catalog, Product, RegularSegment } from "@/domain/catalog";
import { recipeCost } from "@/domain/costing";
import { datesIn, PAST_SPECIAL_ORDERS, type CustomerSale, type DeliveryRecord } from "@/domain/history";
import type { Order } from "@/domain/production-run";
import { REGULAR_CUSTOMERS, type RegularCustomer } from "./catalog-data";
import { pastSpecialUnits } from "./past-special-orders";
import { pseudoRandomBetween } from "./pseudo-random";

const HISTORY_DAYS = 56;
const DAYS_BEFORE_THE_START_WITH_OVEN_FAILURE = 10;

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

const DEMAND_BY_WEEKDAY: Record<RegularSegment, readonly number[]> = {
  supermarket: [1.1, 0.85, 0.8, 0.85, 1, 1.15, 1.25],
  institution: [0.7, 1, 1, 1, 1, 1, 0.7],
  restaurant: [1.25, 0.6, 0.7, 0.8, 1, 1.25, 1.4],
  hospitality: [1.15, 0.8, 0.8, 0.85, 1, 1.1, 1.25],
};

const DEMAND_WHEN_THE_CITY_CLOSES: Record<RegularSegment, number> = {
  supermarket: 0,
  institution: 0.5,
  restaurant: 0.4,
  hospitality: 1,
};

const UNSOLD_RATE: Record<RegularSegment, readonly [number, number]> = {
  supermarket: [0.02, 0.06],
  institution: [0, 0.01],
  restaurant: [0, 0.03],
  hospitality: [0.01, 0.05],
};

function demandOn(date: IsoDate, segment: RegularSegment): number {
  if (isCityClosed(date)) return DEMAND_WHEN_THE_CITY_CLOSES[segment];
  return DEMAND_BY_WEEKDAY[segment][isHoliday(date) ? SUNDAY : weekdayOf(date)] ?? 1;
}

function orderedUnits(customer: RegularCustomer, { id: productId, orderStep }: Product, deliveryDate: IsoDate): number {
  const usualUnits = USUAL_ORDERS[customer.id]?.[productId] ?? 0;
  const daysSinceMonday = (weekdayOf(deliveryDate) + 6) % 7;
  const weekKey = `week/${addDays(deliveryDate, -daysSinceMonday)}/${customer.segment}`;
  const weekFactor = pseudoRandomBetween(weekKey, 0.92, 1.08);
  const variation = pseudoRandomBetween(`${deliveryDate}/${customer.id}/${productId}`, 0.93, 1.07);
  return (
    Math.round((usualUnits * demandOn(deliveryDate, customer.segment) * weekFactor * variation) / orderStep) * orderStep
  );
}

export function buildRunOrders(productionDate: IsoDate, catalog: Catalog): Order[] {
  const deliveryDates = coveredDeliveries(productionDate);
  return catalog.products.flatMap((product) =>
    REGULAR_CUSTOMERS.map((customer) => {
      const units = deliveryDates.reduce((total, date) => total + orderedUnits(customer, product, date), 0);
      return { customerId: customer.id, productId: product.id, units, originalUnits: units };
    }),
  );
}

export function buildDeliveryRecords(
  deliveryDate: IsoDate,
  catalog: Catalog,
  hadOvenFailure = false,
): DeliveryRecord[] {
  return catalog.products.flatMap((product) => {
    const sales = REGULAR_CUSTOMERS.flatMap((customer): CustomerSale[] => {
      const dispatchedUnits = orderedUnits(customer, product, deliveryDate);
      if (dispatchedUnits === 0) return [];
      const [minimum, maximum] = UNSOLD_RATE[customer.segment];
      const unsoldKey = `unsold/${deliveryDate}/${customer.id}/${product.id}`;
      const unsoldUnits = Math.round(dispatchedUnits * pseudoRandomBetween(unsoldKey, minimum, maximum));
      return [{ customerId: customer.id, dispatchedUnits, soldUnits: dispatchedUnits - unsoldUnits }];
    });
    const specialUnits = pastSpecialUnits(deliveryDate, product.id);
    if (specialUnits > 0) {
      sales.push({ customerId: PAST_SPECIAL_ORDERS, dispatchedUnits: specialUnits, soldUnits: specialUnits });
    }
    if (sales.length === 0) return [];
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

export function ovenFailureDate(startedOn: IsoDate): IsoDate {
  return addDays(previousProductionDate(startedOn), -DAYS_BEFORE_THE_START_WITH_OVEN_FAILURE);
}

export function buildDeliveriesOfNight(
  productionDate: IsoDate,
  startedOn: IsoDate,
  catalog: Catalog,
): DeliveryRecord[] {
  const failureDate = ovenFailureDate(startedOn);
  return coveredDeliveries(productionDate).flatMap((date) => buildDeliveryRecords(date, catalog, date === failureDate));
}

export function buildHistory(productionDate: IsoDate, startedOn: IsoDate, catalog: Catalog): DeliveryRecord[] {
  const lastDeliveryDate = previousProductionDate(productionDate);
  const failureDate = ovenFailureDate(startedOn);
  return datesIn({ lastDate: lastDeliveryDate, days: HISTORY_DAYS }).flatMap((date) =>
    buildDeliveryRecords(date, catalog, date === failureDate),
  );
}
