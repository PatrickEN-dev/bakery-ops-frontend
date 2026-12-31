import { coveredDeliveries, previousProductionDate, type IsoDate } from "@/domain/calendar";
import { findById, type Catalog } from "@/domain/catalog";
import { recipeCost } from "@/domain/costing";
import { PAST_SPECIAL_ORDERS, type DeliveryRecord } from "@/domain/history";
import { USUAL_DESTINATION, type BreadLoss, type LateOrder, type NightStop } from "@/domain/night-floor";
import { compareWithRecipes } from "@/domain/night-path";
import { momentOfNight, type PastNight } from "@/domain/past-night";
import {
  dispatchBalance,
  gramsOf,
  orderKey,
  pickingList,
  SCALE_PRECISION_GRAMS,
  type CustomerQuantity,
  type IngredientQuantity,
  type NightDates,
  type Order,
  type ProducedQuantity,
  type ProductQuantity,
} from "@/domain/production-run";
import type { SpecialOrder } from "@/domain/special-order";
import { buildCatalog } from "./catalog-data";
import { buildDeliveriesOfNight, ovenFailureDate } from "./demand";
import { fictionalFloor } from "./fictional-floor";
import { fictionalLosses } from "./past-losses";
import { specialOrdersOfPastNight } from "./past-special-orders";
import { PLANT } from "./plant-data";
import { pseudoRandomBetween } from "./pseudo-random";

type Trouble = { shortCustomers: number; stop: Pick<NightStop, "cause" | "minutes"> | null };

type NightFacts = {
  baked: ProductQuantity[];
  losses: BreadLoss[];
  produced: ProducedQuantity[];
  dispatched: CustomerQuantity[];
  specialOrders: SpecialOrder[];
};

const NO_TROUBLE: Trouble = { shortCustomers: 0, stop: null };
const OVEN_FAILURE: Trouble = { shortCustomers: 2, stop: { cause: "equipment", minutes: 55 } };
const NO_EMPTY_RACK: Trouble = { shortCustomers: 0, stop: { cause: "no-rack", minutes: 15 } };
const NOT_ENOUGH_BREAD: Trouble = { shortCustomers: 1, stop: null };
const CHANGED_AFTER_CLOSING_AT = 15 * 60 + 20;
const NIGHTS_SINCE_THE_RACKS_RAN_OUT = 5;
const NIGHTS_THAT_MAY_BE_SHORT = [3, 7, 4, 8, 2, 6, 9, 12, 13, 14];
const SHORT_NIGHTS = 2;
const LEAST_STEPS_TO_MISS_A_FEW = 7;
const SHARE_WEIGHED_AS_ASKED = 0.5;

export function fictionalNights(nights: readonly NightDates[], startedOn: IsoDate): PastNight[] {
  const catalog = buildCatalog("en");
  const troubles = troublesBefore(startedOn, catalog);
  return nights.map((night) =>
    fictionalNight(night, startedOn, catalog, troubles.get(night.productionDate) ?? NO_TROUBLE),
  );
}

function fictionalNight(
  { productionDate, deliveryDates }: NightDates,
  startedOn: IsoDate,
  catalog: Catalog,
  { shortCustomers, stop }: Trouble,
): PastNight {
  const { products, ingredients } = catalog;
  const facts = factsOf(deliveryDates, startedOn, catalog);
  const { baked, losses, produced, dispatched, specialOrders } = facts;
  const orders = ordersBefore(facts, catalog, productionDate, shortCustomers);
  const isAlreadyInTheStock = productionDate === previousProductionDate(startedOn);
  const asked = pickingList(baked, catalog);
  const picked = isAlreadyInTheStock ? asked : asked.map((item) => weighed(item, productionDate));
  return {
    run: {
      productionDate,
      deliveryDates,
      stage: "dispatched",
      orders,
      picked: ingredients.map(({ id: ingredientId, packGrams, packPriceCents }) => ({
        ingredientId,
        grams: gramsOf(picked, ingredientId),
        packGrams,
        packPriceCents,
      })),
      recipes: products.map(({ id: productId, recipe }) => ({ productId, recipe })),
      produced,
      losses: losses.map(({ productId, units, cause, destination }) => {
        const { unitCostCents } = recipeCost(findById(products, productId), ingredients);
        return { productId, units, unitCostCents, cause, destination };
      }),
      ...compareWithRecipes(picked, baked, catalog),
      dispatched,
    },
    floor: {
      ...fictionalFloor({ productionDate, deliveryDates, orders }, products, stop),
      losses,
      lateOrders: stop ? [] : lateOrdersOf(orders, dispatched, productionDate),
    },
    plant: PLANT,
    specialOrders,
  };
}

function lateOrdersOf(
  orders: readonly Order[],
  dispatched: readonly CustomerQuantity[],
  productionDate: IsoDate,
): LateOrder[] {
  return orders.flatMap((order) => {
    const { customerId, productId, units: after } = order;
    const before = dispatched.find((line) => orderKey(line) === orderKey(order))?.units ?? after;
    const at = momentOfNight(productionDate, CHANGED_AFTER_CLOSING_AT);
    return before < after ? [{ customerId, productId, before, after, at }] : [];
  });
}

function troublesBefore(startedOn: IsoDate, catalog: Catalog): Map<IsoDate, Trouble> {
  const ovenFailedOn = previousProductionDate(ovenFailureDate(startedOn));
  const shortNights = NIGHTS_THAT_MAY_BE_SHORT.map((count) => nightBefore(startedOn, count))
    .filter((night) => night !== ovenFailedOn)
    .filter((night) => linesThatMayMissAFew(factsOf(coveredDeliveries(night), startedOn, catalog), catalog).length > 0)
    .slice(0, SHORT_NIGHTS);
  return new Map([
    ...shortNights.map((night) => [night, NOT_ENOUGH_BREAD] as const),
    [nightBefore(startedOn, NIGHTS_SINCE_THE_RACKS_RAN_OUT), NO_EMPTY_RACK],
    [ovenFailedOn, OVEN_FAILURE],
  ]);
}

function nightBefore(date: IsoDate, count: number): IsoDate {
  return count === 0 ? date : nightBefore(previousProductionDate(date), count - 1);
}

function factsOf(deliveryDates: readonly IsoDate[], startedOn: IsoDate, catalog: Catalog): NightFacts {
  const records = buildDeliveriesOfNight(deliveryDates, startedOn, catalog);
  const specialOrders = specialOrdersOfPastNight(deliveryDates);
  const losses = lossesOf(records);
  const baked = catalog.products.map(({ id: productId }) => ({ productId, units: producedUnits(records, productId) }));
  return {
    baked,
    losses,
    specialOrders,
    produced: catalog.products.map((product) => ({
      productId: product.id,
      units: dispatchBalance(baked, losses, product.id),
      unitCostCents: recipeCost(product, catalog.ingredients).unitCostCents,
    })),
    dispatched: [
      ...regularLines(records),
      ...specialOrders.flatMap(({ id: customerId, items }) => items.map((item) => ({ customerId, ...item }))),
    ],
  };
}

function producedUnits(records: readonly DeliveryRecord[], productId: string): number {
  return records.reduce((total, record) => (record.productId === productId ? total + record.producedUnits : total), 0);
}

function regularLines(records: readonly DeliveryRecord[]): CustomerQuantity[] {
  const lines = new Map<string, CustomerQuantity>();
  for (const { productId, sales } of records) {
    for (const { customerId, dispatchedUnits } of sales) {
      if (customerId === PAST_SPECIAL_ORDERS) continue;
      const key = orderKey({ customerId, productId });
      lines.set(key, { customerId, productId, units: (lines.get(key)?.units ?? 0) + dispatchedUnits });
    }
  }
  return [...lines.values()];
}

function lossesOf(records: readonly DeliveryRecord[]): BreadLoss[] {
  return fictionalLosses(records).flatMap(({ productId, units, cause }, index) =>
    cause === "left-over"
      ? []
      : { id: `loss-${index + 1}`, productId, units, cause, destination: USUAL_DESTINATION[cause], cartNumber: null },
  );
}

function linesThatMayMissAFew(
  { dispatched, produced, specialOrders }: NightFacts,
  { products }: Pick<Catalog, "products">,
): CustomerQuantity[] {
  return dispatched.filter(({ customerId, productId, units }) => {
    const isAllShipped = dispatchBalance(produced, dispatched, productId) === 0;
    const isLarge = units >= findById(products, productId).orderStep * LEAST_STEPS_TO_MISS_A_FEW;
    return isAllShipped && isLarge && !specialOrders.some(({ id }) => id === customerId);
  });
}

function ordersBefore(facts: NightFacts, catalog: Catalog, productionDate: IsoDate, shortCustomers: number): Order[] {
  const keyOf = (line: CustomerQuantity) => `short/${productionDate}/${orderKey(line)}`;
  const turnOf = (line: CustomerQuantity) => pseudoRandomBetween(keyOf(line), 0, 1);
  const inTurn = linesThatMayMissAFew(facts, catalog).toSorted((a, b) => turnOf(a) - turnOf(b));
  const short = inTurn
    .filter((line, index) => inTurn.findIndex(({ customerId }) => customerId === line.customerId) === index)
    .slice(0, shortCustomers);
  return facts.dispatched.map((line) => {
    const { orderStep } = findById(catalog.products, line.productId);
    const steps = Math.round((line.units * pseudoRandomBetween(`rate/${keyOf(line)}`, 0.03, 0.08)) / orderStep);
    const units = line.units + (short.includes(line) ? Math.max(1, steps) * orderStep : 0);
    return { ...line, units, originalUnits: units };
  });
}

function weighed({ ingredientId, grams }: IngredientQuantity, productionDate: IsoDate): IngredientQuantity {
  const key = `${productionDate}/${ingredientId}`;
  if (pseudoRandomBetween(`weighed/${key}`, 0, 1) < SHARE_WEIGHED_AS_ASKED) return { ingredientId, grams };
  const difference = grams * pseudoRandomBetween(`scale/${key}`, -0.008, 0.015);
  return { ingredientId, grams: grams + Math.round(difference / SCALE_PRECISION_GRAMS) * SCALE_PRECISION_GRAMS };
}
