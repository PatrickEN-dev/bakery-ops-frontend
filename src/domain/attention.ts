import { needsCheck } from "./bake-nights";
import { coveredDeliveries, isHoliday, type IsoDate } from "./calendar";
import type { Customer } from "./catalog";
import type { ReportedDelivery } from "./history";
import { nightPath, type RecipeDifference } from "./night-path";
import { quantitiesBeyond, type ProductQuantity } from "./production-run";
import {
  ingredientNeeds,
  lateArrivals,
  missingToPick,
  suggestPurchases,
  type Forecast,
  type LateArrival,
  type SuggestedPurchase,
} from "./purchasing";
import { ordersByCustomer, type CustomerOrder } from "./usual-orders";

type ShortDelivery = { customerId: string; missing: ProductQuantity[] };

type AttentionItem =
  | { kind: "short-delivery"; deliveries: ShortDelivery[] }
  | { kind: "above-recipe"; difference: RecipeDifference }
  | ({ kind: "late-arrival" } & LateArrival)
  | { kind: "short-stock"; purchases: SuggestedPurchase[]; mostUrgent: SuggestedPurchase }
  | { kind: "unusual-orders"; orders: CustomerOrder[]; holiday?: IsoDate }
  | {
      kind: "special-day";
      occasion: "holiday" | "payday";
      deliveryDate: IsoDate;
      productionDate: IsoDate;
      quantities: readonly ProductQuantity[];
    };

type AttentionInput = Forecast & { customers: readonly Customer[]; history: readonly ReportedDelivery[] };

export function findAttention(input: AttentionInput): AttentionItem[] {
  return [
    ...shortDeliveries(input),
    ...ingredientsAboveRecipe(input),
    ...shortStock(input),
    ...unusualOrders(input),
    ...specialDay(input),
  ];
}

function shortDeliveries({ run, customers }: AttentionInput): AttentionItem[] {
  if (run.stage !== "dispatched") return [];
  const deliveries = customers.flatMap(({ id: customerId }) => {
    const ofTheCustomer = (line: { customerId: string }) => line.customerId === customerId;
    const missing = quantitiesBeyond(run.orders.filter(ofTheCustomer), run.dispatched.filter(ofTheCustomer));
    return missing.length > 0 ? { customerId, missing } : [];
  });
  return deliveries.length > 0 ? [{ kind: "short-delivery", deliveries }] : [];
}

function ingredientsAboveRecipe({ run }: AttentionInput): AttentionItem[] {
  if (run.stage !== "dispatched") return [];
  const { above } = nightPath(run);
  return above?.isLarge ? [{ kind: "above-recipe", difference: above }] : [];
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

function unusualOrders({ run, catalog, customers, history }: AttentionInput): AttentionItem[] {
  if (run.stage !== "open") return [];
  const deliveryDates = coveredDeliveries(run.productionDate);
  const { products } = catalog;
  const orders = ordersByCustomer(run.orders, { customers, products }, history, deliveryDates).filter(
    ({ isUnusual }) => isUnusual,
  );
  const wasChanged = run.orders.some(
    (order) => order.units !== order.originalUnits && orders.some(({ customerId }) => customerId === order.customerId),
  );
  const holiday = wasChanged ? undefined : deliveryDates.find(isHoliday);
  return orders.length > 0 ? [{ kind: "unusual-orders", orders, holiday }] : [];
}

function specialDay({ plannedDeliveries }: AttentionInput): AttentionItem[] {
  const [nextDelivery] = plannedDeliveries;
  const toCheck = plannedDeliveries.filter(needsCheck);
  const holiday = toCheck.find(({ deliveryDate }) => isHoliday(deliveryDate));
  const special = holiday ?? toCheck.find(({ productionDate }) => productionDate === nextDelivery?.productionDate);
  if (!special) return [];
  const { deliveryDate, productionDate, quantities } = special;
  const occasion = holiday ? "holiday" : "payday";
  return [{ kind: "special-day", occasion, deliveryDate, productionDate, quantities }];
}
