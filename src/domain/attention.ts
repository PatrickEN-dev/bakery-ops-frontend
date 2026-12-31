import { bakeNights, needsCheck } from "./bake-nights";
import { blockedBread, nightsOnRecord, type BlockedBread } from "./blocked-bread";
import { bakeryDateOf, DAYS_PER_WEEK, isHoliday, type IsoDate } from "./calendar";
import type { Customer } from "./catalog";
import { lastDeliveryAttention, lastNightAttention, type DeliveryAttention } from "./delivery-attention";
import { floorAttention, programOfTonight, type FloorAttention, type OvenInput } from "./floor-attention";
import { lastClosedPeriod, pairedSales, type ReportedDelivery } from "./history";
import { hasOvenStarted } from "./night-clock";
import { missingCarts, missingOvenMinutes } from "./oven-program";
import type { PastNight } from "./past-night";
import { productsAtALoss, productsWithSmallerMargin, type ProductAtALoss, type SmallerMargin } from "./product-margins";
import type { ProductQuantity } from "./production-run";
import {
  ingredientNeeds,
  lateArrivals,
  missingToPick,
  suggestPurchases,
  type Forecast,
  type IngredientNeed,
  type LateArrival,
  type SuggestedPurchase,
} from "./purchasing";
import type { OpenPurchase } from "./stock";
import { overdueUpkeep, type Upkeep } from "./upkeep";
import { ordersByCustomer, type CustomerOrder } from "./usual-orders";

type FullNight = { productionDate: IsoDate; missingMinutes: number };

type AttentionItem =
  | FloorAttention
  | DeliveryAttention
  | ({ kind: "blocked-bread" } & BlockedBread)
  | { kind: "full-oven"; nights: FullNight[]; isTonight: boolean }
  | { kind: "missing-carts"; missing: number; used: number }
  | { kind: "overdue-purchase"; purchases: OpenPurchase[] }
  | ({ kind: "late-arrival" } & LateArrival)
  | { kind: "short-stock"; purchases: SuggestedPurchase[]; mostUrgent: SuggestedPurchase }
  | { kind: "unused-stock"; needs: IngredientNeed[] }
  | { kind: "unusual-orders"; orders: CustomerOrder[]; holiday?: IsoDate }
  | {
      kind: "special-day";
      occasion: "holiday" | "payday";
      deliveryDate: IsoDate;
      productionDate: IsoDate;
      quantities: readonly ProductQuantity[];
    }
  | { kind: "overdue-upkeep"; overdue: ReturnType<typeof overdueUpkeep> }
  | { kind: "sold-at-a-loss"; products: ProductAtALoss[] }
  | { kind: "smaller-margin"; products: SmallerMargin[] };

type AttentionInput = Forecast &
  OvenInput & {
    customers: readonly Customer[];
    history: readonly ReportedDelivery[];
    nights: readonly PastNight[];
    upkeep: readonly Upkeep[];
    now: Date;
  };

export function findAttention(input: AttentionInput): AttentionItem[] {
  const onTheFloor = floorAttention(input);
  const isTonightLate = onTheFloor.some(({ kind }) => kind === "route-late");
  return [
    ...onTheFloor,
    ...breadToDecide(input),
    ...fullOven(input, isTonightLate),
    ...tooFewCarts(input),
    ...purchasesNotHere(input),
    ...shortStock(input),
    ...unusualOrders(input),
    ...lastNightAttention(input),
    ...lastDeliveryAttention(input),
    ...specialDay(input),
    ...unusedStock(input),
    ...upkeepToDo(input),
    ...weakProducts(input),
  ];
}

export function nightsBeyondTheOven(input: OvenInput): FullNight[] {
  const { run, catalog, plant } = input;
  return bakeNights(input)
    .map(({ productionDate, regular, booked }) => ({
      productionDate,
      missingMinutes:
        productionDate === run.productionDate
          ? missingMinutesTonight(input)
          : missingOvenMinutes([...regular, ...booked], catalog.products, plant),
    }))
    .filter(({ missingMinutes }) => missingMinutes > 0);
}

function missingMinutesTonight(input: OvenInput): number {
  return canChangeTonight(input) ? programOfTonight(input).missingMinutes : 0;
}

function canChangeTonight({ run: { stage }, floor }: OvenInput): boolean {
  return stage === "open" || (stage === "picked" && !hasOvenStarted(floor));
}

function breadToDecide({ run, floor, plant, nights, catalog }: AttentionInput): AttentionItem[] {
  return blockedBread(nightsOnRecord({ run, floor, plant }, nights), catalog.products).map((bread) => ({
    kind: "blocked-bread",
    ...bread,
  }));
}

function tooFewCarts(input: AttentionInput): AttentionItem[] {
  if (!canChangeTonight(input)) return [];
  const program = programOfTonight(input);
  const missing = missingCarts(program, input.plant);
  return missing > 0 ? [{ kind: "missing-carts", missing, used: program.carts.length }] : [];
}

function fullOven(input: AttentionInput, isTonightLate: boolean): AttentionItem[] {
  const nights = nightsBeyondTheOven(input).filter(
    ({ productionDate }) => !isTonightLate || productionDate !== input.run.productionDate,
  );
  const [first] = nights;
  if (!first) return [];
  return [{ kind: "full-oven", nights, isTonight: first.productionDate === input.run.productionDate }];
}

function purchasesNotHere({ run, stock }: AttentionInput): AttentionItem[] {
  const purchases = stock.openPurchases
    .filter(({ expectedOn }) => expectedOn < run.productionDate)
    .toSorted((a, b) => a.expectedOn.localeCompare(b.expectedOn));
  return purchases.length > 0 ? [{ kind: "overdue-purchase", purchases }] : [];
}

function shortStock(input: AttentionInput): AttentionItem[] {
  const missingTonight = missingToPick(input);
  const needs = ingredientNeeds(input).filter(
    ({ ingredient }) => !missingTonight.some(({ id }) => id === ingredient.id),
  );
  const late = lateArrivals(needs, input.run).map((arrival) => ({ kind: "late-arrival" as const, ...arrival }));
  const purchases = suggestPurchases(needs, input);
  const [mostUrgent] = purchases;
  return mostUrgent ? [...late, { kind: "short-stock", purchases, mostUrgent }] : late;
}

function unusedStock(input: AttentionInput): AttentionItem[] {
  const needs = ingredientNeeds(input).filter(({ unused }) => unused.length > 0);
  return needs.length > 0 ? [{ kind: "unused-stock", needs }] : [];
}

function unusualOrders({ run, workDays, catalog, customers, history }: AttentionInput): AttentionItem[] {
  if (run.stage !== "open") return [];
  const { deliveryDates } = run;
  const { products } = catalog;
  const orders = ordersByCustomer(run.orders, { customers, products }, history, deliveryDates, workDays).filter(
    ({ isUnusual }) => isUnusual,
  );
  const wasChanged = run.orders.some(
    (order) => order.units !== order.originalUnits && orders.some(({ customerId }) => customerId === order.customerId),
  );
  const holiday = wasChanged ? undefined : deliveryDates.find((date) => isHoliday(date, workDays));
  return orders.length > 0 ? [{ kind: "unusual-orders", orders, holiday }] : [];
}

function specialDay({ plannedDeliveries, workDays }: AttentionInput): AttentionItem[] {
  const [nextDelivery] = plannedDeliveries;
  const toCheck = plannedDeliveries.filter((delivery) => needsCheck(delivery, workDays));
  const holiday = toCheck.find(({ deliveryDate }) => isHoliday(deliveryDate, workDays));
  const special = holiday ?? toCheck.find(({ productionDate }) => productionDate === nextDelivery?.productionDate);
  if (!special) return [];
  const { deliveryDate, productionDate, quantities } = special;
  const occasion = holiday ? "holiday" : "payday";
  return [{ kind: "special-day", occasion, deliveryDate, productionDate, quantities }];
}

function upkeepToDo({ upkeep, now }: AttentionInput): AttentionItem[] {
  const overdue = overdueUpkeep(upkeep, bakeryDateOf(now));
  return overdue.length > 0 ? [{ kind: "overdue-upkeep", overdue }] : [];
}

function weakProducts({ run, catalog, history }: AttentionInput): AttentionItem[] {
  const atALoss = productsAtALoss(catalog);
  const others = catalog.products.filter((product) => !atALoss.some((losing) => losing.product.id === product.id));
  const period = lastClosedPeriod(history, run.productionDate, DAYS_PER_WEEK);
  const smaller = productsWithSmallerMargin(pairedSales(history, period), others, period);
  return [
    ...(atALoss.length > 0 ? [{ kind: "sold-at-a-loss" as const, products: atALoss }] : []),
    ...(smaller.length > 0 ? [{ kind: "smaller-margin" as const, products: smaller }] : []),
  ];
}
