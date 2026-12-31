import { findById } from "@/domain/catalog";
import { openStop, stoppedMinutes, type NightFloor } from "@/domain/night-floor";
import type { OvenProgram } from "@/domain/oven-program";
import { routesOfTheNight, type Plant } from "@/domain/plant";
import type { ProductionRun } from "@/domain/production-run";
import { describeRoute } from "@/i18n/describe-route";
import type { Localization } from "@/i18n/localization";
import { isNightWorking, type CartOnTheFloor } from "./carts-on-the-floor";

export function describeOven(
  localization: Localization,
  run: ProductionRun,
  { carts, startsAt, missingMinutes, lateRoutes }: OvenProgram,
  floor: NightFloor,
): { title: string; note?: string } {
  const { messages, format } = localization;
  const { oven: text, stop: stopText } = messages.shopFloor;
  if (carts.length === 0) return { title: text.empty };
  const stop = isNightWorking(run) ? openStop(floor) : null;
  if (stop) return { title: stopText.stoppedSince(format.timeOf(stop.startedAt)) };
  const stopped = stoppedMinutes(floor);
  const total = stopText.total(format.duration(stopped));
  const [latest] = lateRoutes.toSorted((a, b) => b.minutes - a.minutes);
  if (latest && stopped > 0) {
    const route = describeRoute(localization, latest.route);
    return { title: text.routeLate(route, format.duration(latest.minutes)), note: total };
  }
  if (missingMinutes > 0) {
    return { title: text.doesNotFit(format.duration(missingMinutes)), note: text.fewerOrStart };
  }
  const title = text.startsAt(format.time(startsAt));
  if (run.stage === "open") return { title, note: text.beforePicking };
  if (run.stage === "dispatched") return { title };
  return { title, note: stopped > 0 ? `${total} ${text.allInTime}` : text.allInTime };
}

export function describeCartState({ messages, format }: Localization, { cart, status }: CartOnTheFloor): string {
  const text = messages.shopFloor.oven;
  if (status.heldAt) return text.held(format.celsius(status.heldAt.celsius));
  if (status.next === null) return text.states.done;
  return status.next === "baked" && !cart.baking.restsInTheCold ? text.doughless : text.states[status.next];
}

export function groupedByDestination(
  localization: Localization,
  carts: readonly CartOnTheFloor[],
  plant: Plant,
): { title: string; carts: CartOnTheFloor[] }[] {
  const text = localization.messages.shopFloor.oven;
  const routes = routesOfTheNight(plant);
  const groups: { title: string; carts: CartOnTheFloor[] }[] = [];
  for (const entry of carts) {
    const { isForNextDelivery, routeId } = entry.cart;
    const title = isForNextDelivery
      ? text.forNextDelivery
      : text.forRoute(describeRoute(localization, findById(routes, routeId)));
    const last = groups.at(-1);
    if (last?.title === title) last.carts.push(entry);
    else groups.push({ title, carts: [entry] });
  }
  return groups;
}
