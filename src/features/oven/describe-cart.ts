import { waitsForTheOven, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { coldRest, isNearlyEmpty, packingTimes } from "@/domain/cart-times";
import { findById, type Product } from "@/domain/catalog";
import { inTheColdBy, type PlannedDough } from "@/domain/dough-plan";
import type { Cart } from "@/domain/oven-program";
import { routesOfTheNight, type Plant } from "@/domain/plant";
import { describeQuantities } from "@/i18n/describe-quantities";
import { describeRoute } from "@/i18n/describe-route";
import type { Localization } from "@/i18n/localization";

type CartSurroundings = { product: Product; plant: Plant; dough: PlannedDough | undefined; leftBehind: number | null };

export function describeCartState(
  { messages, format }: Localization,
  entry: CartOnTheFloor,
  plant: Plant,
  now: number,
): string {
  const { cart, status, losses, isLost, isBlocked, leftColdAt } = entry;
  const { oven: text, loss: lossText } = messages.shopFloor;
  const { cooling, cold } = messages.ovenFloor;
  const lastLoss = losses.at(-1);
  if (isBlocked) return lossText.destinations.held.toLowerCase();
  if (isLost && lastLoss) return lossText.causes[lastLoss.cause].toLowerCase();
  if (status.heldAt) return text.held(format.celsius(status.heldAt.celsius));
  if (status.next === null) return text.states.done;
  if (status.next === "dough") return text.states.dough;
  const packing = packingTimes(entry, plant);
  if (packing) {
    const { coolAt, packBy } = packing;
    return now < coolAt ? cooling.until(format.time(coolAt)) : cooling.packBy(format.time(packBy));
  }
  if (!cart.baking.restsInTheCold) return text.doughless;
  return leftColdAt === null
    ? text.outOfTheCold(format.time(cart.outOfTheColdAt))
    : cold.outSince(format.time(leftColdAt));
}

export function describeCart(
  localization: Localization,
  entry: CartOnTheFloor,
  { product, plant, dough, leftBehind }: CartSurroundings,
): string[] {
  const { shopFloor, ovenFloor } = localization.messages;
  const text = ovenFloor.cart;
  return [
    ...(isNearlyEmpty(entry.cart) ? [describeFewUnits(localization, entry, product)] : []),
    ...(dough && dough.count > 1 ? [text.fromDough(dough.number, dough.count)] : []),
    ...(waitsForTheOven(entry) ? describeWayToTheOven(localization, entry, plant) : []),
    ...(entry.status.next === "packed" ? describePacking(localization, entry, plant) : []),
    ...(leftBehind === null ? [] : [text.passedOver(shopFloor.oven.cart(leftBehind))]),
  ];
}

export function describeHours(
  localization: Localization,
  { cart, plan }: Pick<CartOnTheFloor, "cart" | "plan">,
  plant: Plant,
): string[] {
  const { messages, format } = localization;
  return [
    ...(cart.baking.restsInTheCold
      ? [
          messages.shopFloor.ovenNight.inTheColdBy(format.time(inTheColdBy(plan))),
          messages.shopFloor.oven.outOfTheCold(format.time(cart.outOfTheColdAt)),
        ]
      : []),
    describeIntoTheOven(localization, cart, plant),
    messages.ovenFloor.sheet.outOfTheOven(format.time(cart.outAt)),
  ];
}

export function describeFewUnits(
  localization: Localization,
  { cart: { baking }, remainingUnits }: Pick<CartOnTheFloor, "cart" | "remainingUnits">,
  product: Product,
): string {
  const { messages, format } = localization;
  return messages.ovenFloor.cart.fewUnits(
    describeQuantities(localization, [{ productId: product.id, units: remainingUnits }], [product]),
    format.units(baking.unitsPerCart),
  );
}

export function describeCartDestination(
  localization: Localization,
  { isForNextDelivery, routeId }: Cart,
  plant: Plant,
): string {
  const text = localization.messages.shopFloor.oven;
  if (isForNextDelivery) return text.forNextDelivery;
  return text.forRoute(describeRoute(localization, findById(routesOfTheNight(plant), routeId), plant.routes));
}

function describeWayToTheOven(localization: Localization, entry: CartOnTheFloor, plant: Plant): string[] {
  const { messages, format } = localization;
  const { cart, plan, leftColdAt } = entry;
  const { oven, ovenNight } = messages.shopFloor;
  const text = messages.ovenFloor.cold;
  const intoTheOven = describeIntoTheOven(localization, cart, plant);
  const outOfTheCold = leftColdAt === null ? [oven.outOfTheCold(format.time(cart.outOfTheColdAt))] : [];
  if (!cart.baking.restsInTheCold) return [intoTheOven];
  const rest = coldRest(entry);
  if (!rest) return [ovenNight.inTheColdBy(format.time(inTheColdBy(plan))), ...outOfTheCold, intoTheOven];
  const { minutes, judgement } = rest;
  if (judgement === "none") return [ovenNight.noRest, text.fingerTest, intoTheOven];
  return [
    ...(judgement === "short" ? [ovenNight.restsOnly(format.duration(minutes))] : []),
    ...(judgement === "long" ? [text.restsLong(format.duration(minutes))] : []),
    ...outOfTheCold,
    ...(leftColdAt === null ? [] : [text.fingerTest]),
    intoTheOven,
  ];
}

function describePacking({ messages, format }: Localization, entry: CartOnTheFloor, plant: Plant): string[] {
  const text = messages.ovenFloor.cooling;
  const packing = packingTimes(entry, plant);
  return packing ? [text.until(format.time(packing.coolAt)), text.packBy(format.time(packing.packBy))] : [];
}

function describeIntoTheOven({ messages, format }: Localization, { baking, oven, inAt }: Cart, plant: Plant): string {
  const { oven: text, ovenNight } = messages.shopFloor;
  const program = text.program(format.celsius(baking.celsius), baking.minutes);
  return plant.ovens > 1
    ? ovenNight.intoOven(oven, format.time(inAt), program)
    : text.intoTheOven(format.time(inAt), program);
}
