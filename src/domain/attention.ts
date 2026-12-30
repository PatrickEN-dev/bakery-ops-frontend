import { needsCheck } from "./bake-nights";
import { coveredDeliveries, isHoliday, type IsoDate } from "./calendar";
import type { Customer } from "./catalog";
import type { DeliveryRecord } from "./history";
import { nightPath, type RecipeDifference } from "./night-path";
import { totalUnits, unitsOf } from "./production-run";
import { ingredientNeeds, missingToPick, suggestPurchases, type Forecast, type SuggestedPurchase } from "./purchasing";
import { ordersByCustomer, type CustomerOrder } from "./usual-orders";

type ShortDelivery = { customerId: string; missingUnits: number; productIds: string[] };

type AttentionItem =
  | { kind: "short-delivery"; deliveries: ShortDelivery[] }
  | { kind: "above-recipe"; difference: RecipeDifference }
  | { kind: "short-stock"; purchases: SuggestedPurchase[]; mostUrgent: SuggestedPurchase }
  | { kind: "unusual-orders"; orders: CustomerOrder[]; holiday?: IsoDate }
  | {
      kind: "special-day";
      occasion: "holiday" | "payday";
      deliveryDate: IsoDate;
      productionDate: IsoDate;
      units: number;
    };

type AttentionInput = Forecast & { customers: readonly Customer[]; history: readonly DeliveryRecord[] };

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
    const received = run.dispatched.filter((line) => line.customerId === customerId);
    const missing = run.orders
      .filter((order) => order.customerId === customerId)
      .map(({ productId, units }) => ({ productId, units: units - unitsOf(received, productId) }))
      .filter(({ units }) => units > 0);
    if (missing.length === 0) return [];
    return { customerId, missingUnits: totalUnits(missing), productIds: missing.map(({ productId }) => productId) };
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
  const purchases = suggestPurchases(needs, input);
  const [mostUrgent] = purchases;
  return mostUrgent ? [{ kind: "short-stock", purchases, mostUrgent }] : [];
}

function unusualOrders({ run, customers, history }: AttentionInput): AttentionItem[] {
  if (run.stage !== "open") return [];
  const deliveryDates = coveredDeliveries(run.productionDate);
  const orders = ordersByCustomer(run.orders, customers, history, deliveryDates).filter(({ isUnusual }) => isUnusual);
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
  return [{ kind: "special-day", occasion, deliveryDate, productionDate, units: totalUnits(quantities) }];
}
