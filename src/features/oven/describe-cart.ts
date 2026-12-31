import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { inTheColdBy } from "@/domain/night-start";
import type { Plant } from "@/domain/plant";
import type { Localization } from "@/i18n/localization";

export function describeCartState(
  { messages, format }: Localization,
  { cart, status, losses, isLost, isBlocked }: CartOnTheFloor,
): string {
  const { oven: text, loss: lossText } = messages.shopFloor;
  const lastLoss = losses.at(-1);
  if (isBlocked) return lossText.destinations.held.toLowerCase();
  if (isLost && lastLoss) return lossText.causes[lastLoss.cause].toLowerCase();
  if (status.heldAt) return text.held(format.celsius(status.heldAt.celsius));
  if (status.next === null) return text.states.done;
  if (status.next !== "baked") return text.states[status.next];
  return cart.baking.restsInTheCold ? text.outOfTheCold(format.time(cart.outOfTheColdAt)) : text.doughless;
}

export function describeCartPlan(localization: Localization, entry: CartOnTheFloor, plant: Plant): string[] {
  const { messages, format } = localization;
  const { oven: text, ovenNight } = messages.shopFloor;
  const { baking, oven, inAt } = entry.cart;
  const program = text.program(format.celsius(baking.celsius), baking.minutes);
  const intoTheOven =
    plant.ovens > 1
      ? ovenNight.intoOven(oven, format.time(inAt), program)
      : text.intoTheOven(format.time(inAt), program);
  return baking.restsInTheCold ? [...describeColdRest(localization, entry, plant), intoTheOven] : [intoTheOven];
}

function describeColdRest(
  { messages, format }: Localization,
  { cart, doughAt }: CartOnTheFloor,
  plant: Plant,
): string[] {
  const { oven, ovenNight } = messages.shopFloor;
  const latest = inTheColdBy(cart, plant);
  const outOfTheCold = oven.outOfTheCold(format.time(cart.outOfTheColdAt));
  if (doughAt === null) return [ovenNight.inTheColdBy(format.time(latest)), outOfTheCold];
  if (doughAt <= latest) return [outOfTheCold];
  if (doughAt >= cart.outOfTheColdAt) return [ovenNight.noRest];
  return [ovenNight.restsOnly(format.duration(cart.outOfTheColdAt - doughAt)), outOfTheCold];
}
