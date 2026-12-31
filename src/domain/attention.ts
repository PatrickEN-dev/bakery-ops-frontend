import { bakeNights, needsCheck, type NightPlan } from "./bake-nights";
import { blockedBread, nightsOnRecord, type BlockedBread } from "./blocked-bread";
import { coveredDeliveries, isHoliday, minutesAfterMidnightOf, type IsoDate } from "./calendar";
import { cartsOnTheFloor } from "./carts-on-the-floor";
import type { Catalog, Customer } from "./catalog";
import type { ReportedDelivery } from "./history";
import {
  badColdRoom,
  heldCarts,
  isNightWorking,
  openStop,
  stoppedMinutes,
  type ColdRoomReading,
  type HeldCart,
  type NightFloor,
  type OvenStop,
} from "./night-floor";
import { nightDelay, type NightDelay } from "./night-clock";
import { nightPath, type RecipeDifference } from "./night-path";
import { missingCarts, missingOvenMinutes, ovenProgram } from "./oven-program";
import type { PastNight } from "./past-night";
import type { Plant, Route } from "./plant";
import { catalogOfNight, quantitiesBeyond, type ProductQuantity } from "./production-run";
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
import { ordersByCustomer, type CustomerOrder } from "./usual-orders";

type ShortDelivery = { customerId: string; missing: ProductQuantity[] };

type FullNight = { productionDate: IsoDate; missingMinutes: number };

type AttentionItem =
  | { kind: "oven-stopped"; stop: OvenStop }
  | { kind: "route-late"; route: Route; minutes: number; cart: NightDelay["cart"]; stoppedMinutes: number }
  | { kind: "cold-room"; reading: ColdRoomReading }
  | { kind: "carts-held"; carts: HeldCart[] }
  | ({ kind: "blocked-bread" } & BlockedBread)
  | { kind: "full-oven"; nights: FullNight[]; isTonight: boolean }
  | { kind: "missing-carts"; missing: number; used: number }
  | { kind: "short-delivery"; deliveries: ShortDelivery[] }
  | { kind: "above-recipe"; difference: RecipeDifference }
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
    };

type OvenInput = NightPlan & { catalog: Pick<Catalog, "products" | "ingredients">; plant: Plant; floor: NightFloor };

type AttentionInput = Forecast &
  OvenInput & {
    customers: readonly Customer[];
    history: readonly ReportedDelivery[];
    nights: readonly PastNight[];
    now: Date;
  };

export function findAttention(input: AttentionInput): AttentionItem[] {
  const late = lateRoute(input);
  return [
    ...stoppedOven(input),
    ...late,
    ...stoppedCarts(input),
    ...breadToDecide(input),
    ...coldRoomOutOfRange(input),
    ...fullOven(input, late.length > 0),
    ...tooFewCarts(input),
    ...shortDeliveries(input),
    ...ingredientsAboveRecipe(input),
    ...shortStock(input),
    ...unusedStock(input),
    ...unusualOrders(input),
    ...specialDay(input),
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

function canChangeTonight({ run: { stage } }: OvenInput): boolean {
  return stage === "open" || stage === "picked";
}

function cartsOfTonight(input: OvenInput) {
  return cartsOnTheFloor(programOfTonight(input).carts, input.floor);
}

function programOfTonight({ run, catalog, plant, floor }: OvenInput) {
  return ovenProgram(run, catalogOfNight(run, catalog).products, plant, floor);
}

function stoppedOven({ run, floor }: AttentionInput): AttentionItem[] {
  const stop = isNightWorking(run) ? openStop(floor) : null;
  return stop ? [{ kind: "oven-stopped", stop }] : [];
}

function stoppedCarts(input: AttentionInput): AttentionItem[] {
  if (!isNightWorking(input.run)) return [];
  const carts = heldCarts(programOfTonight(input).carts, input.floor);
  return carts.length > 0 ? [{ kind: "carts-held", carts }] : [];
}

function breadToDecide({ run, floor, plant, nights, catalog }: AttentionInput): AttentionItem[] {
  return blockedBread(nightsOnRecord({ run, floor, plant }, nights), catalog.products).map((bread) => ({
    kind: "blocked-bread",
    ...bread,
  }));
}

function lateRoute(input: AttentionInput): AttentionItem[] {
  const { run, plant, floor, now } = input;
  if (!isNightWorking(run)) return [];
  const minuteNow = minutesAfterMidnightOf(run.productionDate, now);
  const { cart, route } = nightDelay(run, cartsOfTonight(input), plant, floor, minuteNow);
  return route ? [{ kind: "route-late", ...route, cart, stoppedMinutes: stoppedMinutes(floor) }] : [];
}

function coldRoomOutOfRange({ run, floor }: AttentionInput): AttentionItem[] {
  const reading = isNightWorking(run) ? badColdRoom(floor) : null;
  return reading ? [{ kind: "cold-room", reading }] : [];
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

function unusedStock(input: AttentionInput): AttentionItem[] {
  const needs = ingredientNeeds(input).filter(({ unused }) => unused.length > 0);
  return needs.length > 0 ? [{ kind: "unused-stock", needs }] : [];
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
