import { needsCheck } from "./bake-nights";
import { coveredDeliveries, isHoliday, type IsoDate } from "./calendar";
import type { Customer, Ingredient } from "./catalog";
import type { DeliveryRecord } from "./history";
import { nightPath, type RecipeDifference } from "./night-path";
import { totalUnits, unitsOf } from "./production-run";
import { ingredientNeeds, missingToPick, type Forecast, type IngredientNeed } from "./purchasing";
import { ordersByCustomer, type CustomerOrder } from "./usual-orders";

type ShortDelivery = { customerId: string; missingUnits: number; productIds: string[] };

type AwaitedItem = { ingredient: Ingredient; packs: number; needWithout: IngredientNeed };

type AttentionItem =
  | { kind: "short-delivery"; deliveries: ShortDelivery[] }
  | { kind: "above-recipe"; difference: RecipeDifference }
  | { kind: "short-stock"; needs: IngredientNeed[] }
  | { kind: "unusual-orders"; orders: CustomerOrder[]; holiday?: IsoDate }
  | {
      kind: "special-day";
      occasion: "holiday" | "payday";
      deliveryDate: IsoDate;
      productionDate: IsoDate;
      units: number;
    }
  | { kind: "awaited-purchases"; purchases: AwaitedItem[][] };

type AttentionInput = Forecast & { customers: readonly Customer[]; history: readonly DeliveryRecord[] };

export function findAttention(input: AttentionInput): AttentionItem[] {
  return [
    ...shortDeliveries(input),
    ...ingredientsAboveRecipe(input),
    ...shortStock(input),
    ...unusualOrders(input),
    ...specialDay(input),
    ...awaitedPurchases(input),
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
    ({ ingredient, packsToBuy }) => packsToBuy > 0 && !missingTonight.some(({ id }) => id === ingredient.id),
  );
  return needs.length > 0 ? [{ kind: "short-stock", needs }] : [];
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

function awaitedPurchases(input: AttentionInput): AttentionItem[] {
  const { openPurchases } = input.stock;
  const purchases = openPurchases
    .map((purchase) => {
      const withoutIt = openPurchases.filter(({ id }) => id !== purchase.id);
      const needs = ingredientNeeds({ ...input, stock: { ...input.stock, openPurchases: withoutIt } });
      return purchase.items.flatMap(({ ingredientId, packs }) => {
        const needWithout = needs.find(
          ({ ingredient, packsToBuy }) => ingredient.id === ingredientId && packsToBuy > 0,
        );
        return needWithout ? { ingredient: needWithout.ingredient, packs, needWithout } : [];
      });
    })
    .filter((items) => items.length > 0);
  return purchases.length > 0 ? [{ kind: "awaited-purchases", purchases }] : [];
}
