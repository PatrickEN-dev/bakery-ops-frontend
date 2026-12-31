import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { findById, type Product } from "@/domain/catalog";
import { nightDelay } from "@/domain/night-clock";
import { isNightWorking, openStop, stoppedMinutes, type NightFloor } from "@/domain/night-floor";
import { nightStart } from "@/domain/night-start";
import { missingCarts, type OvenProgram } from "@/domain/oven-program";
import { routesOfTheNight, type Plant } from "@/domain/plant";
import type { ProductionRun } from "@/domain/production-run";
import { describeRoute } from "@/i18n/describe-route";
import type { Localization } from "@/i18n/localization";

type OvenNight = {
  run: ProductionRun;
  products: readonly Product[];
  program: OvenProgram;
  carts: readonly CartOnTheFloor[];
  plant: Plant;
  floor: NightFloor;
  now: number;
};

export function describeOven(localization: Localization, night: OvenNight): { title: string; note?: string } {
  const { run, program, carts, plant, floor, now } = night;
  const { messages, format } = localization;
  const { oven: text, stop: stopText, ovenNight } = messages.shopFloor;
  if (carts.length === 0) return { title: text.empty };
  const stop = isNightWorking(run) ? openStop(floor) : null;
  if (stop) return { title: stopText.stoppedSince(format.timeOf(stop.startedAt)) };
  const title = text.startsAt(format.time(program.startsAt));
  if (run.stage === "dispatched") return { title };
  const stopped = stoppedMinutes(floor);
  const total = stopped > 0 ? stopText.total(format.duration(stopped)) : undefined;
  const { cart: lateCart, route: lateRoute } = nightDelay(run, carts, plant, floor, now);
  const cartLate = lateCart && ovenNight.cartLate(text.cart(lateCart.number), format.duration(lateCart.minutes));
  if (lateRoute) {
    const route = describeRoute(localization, lateRoute.route, plant.routes);
    return {
      title: text.routeLate(route, format.duration(lateRoute.minutes)),
      note: cartLate ? `${cartLate}.` : total,
    };
  }
  if (cartLate) return { title: cartLate, note: text.allInTime };
  if (program.missingMinutes > 0) {
    return { title: text.doesNotFit(format.duration(program.missingMinutes)), note: text.fewerOrStart };
  }
  const missing = missingCarts(program, plant);
  if (missing > 0 && run.stage !== "produced") {
    return { title: ovenNight.missingCarts(missing), note: ovenNight.cartsInUse(carts.length, plant.carts) };
  }
  const start = describeStart(localization, night);
  if (run.stage === "open") return { title, note: joined(start, text.beforePicking) };
  return { title, note: joined(total ?? start, text.allInTime) };
}

function describeStart(
  { messages, format }: Localization,
  { run, products, program, carts, plant, now }: OvenNight,
): string | undefined {
  const text = messages.shopFloor.ovenNight;
  const start = nightStart(program, products, plant);
  if (!start || run.stage === "produced" || now > start.ovenOnAt) return undefined;
  const ovenOnAt = format.time(start.ovenOnAt);
  const hasDough = carts.some(({ doughAt }) => doughAt !== null);
  return hasDough ? text.turnOn(ovenOnAt) : text.start(format.time(start.firstDoughAt), ovenOnAt);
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
      : text.forRoute(describeRoute(localization, findById(routes, routeId), plant.routes));
    const last = groups.at(-1);
    if (last?.title === title) last.carts.push(entry);
    else groups.push({ title, carts: [entry] });
  }
  return groups;
}

function joined(...sentences: (string | undefined)[]): string {
  return sentences.filter(Boolean).join(" ");
}
