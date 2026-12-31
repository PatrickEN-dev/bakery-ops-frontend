import { waitsForTheOven, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import type { Product } from "@/domain/catalog";
import { hasOvenStarted, nightDelay, overdueRecords, type NightDelay, type OverdueRecords } from "@/domain/night-clock";
import { isNightWorking, openStops, ovenStoppedMinutes, type NightFloor } from "@/domain/night-floor";
import { nightStart } from "@/domain/night-start";
import { missingCarts, type OvenProgram } from "@/domain/oven-program";
import type { Plant } from "@/domain/plant";
import type { ProductionRun } from "@/domain/production-run";
import { describeRoute } from "@/i18n/describe-route";
import type { Localization } from "@/i18n/localization";
import { describeCartDestination } from "./describe-cart";
import { describeStopPlace } from "./describe-stop";

type OvenNight = {
  run: ProductionRun;
  products: readonly Product[];
  program: OvenProgram;
  carts: readonly CartOnTheFloor[];
  plant: Plant;
  floor: NightFloor;
  now: number;
};

type OvenAnswer = { title: string; period?: string; note?: string; lateRoutes?: string[] };

export function describeOven(localization: Localization, night: OvenNight): OvenAnswer {
  const { run, carts, plant, floor, now } = night;
  const text = localization.messages.shopFloor.oven;
  if (carts.length === 0) return { title: text.empty };
  const delay = nightDelay(run, carts, plant, floor, now);
  const lateMinutes = delay.cart?.minutes ?? 0;
  const endsAt = Math.max(...carts.map(({ cart, bakedAt }) => bakedAt ?? cart.outAt + lateMinutes));
  return {
    period: text.period(carts.length, localization.format.time(endsAt)),
    ...describeNight(localization, night, delay),
  };
}

function describeNight(
  localization: Localization,
  night: OvenNight,
  { cart: lateCart, routes }: NightDelay,
): OvenAnswer {
  const { run, program, carts, plant, floor, now } = night;
  const { messages, format } = localization;
  const { oven: text, stop: stopText, ovenNight } = messages.shopFloor;
  if (run.stage === "dispatched") return { title: messages.ovenFloor.allBaked };
  const lateRoutes = routes.map(({ route, minutes }) =>
    text.routeLate(describeRoute(localization, route, plant.routes), format.duration(minutes)),
  );
  const stops = isNightWorking(run) ? openStops(floor) : [];
  if (stops.length > 0) {
    const places = stops.map((stop) => describeStopPlace(localization, stop, plant).toLowerCase());
    return { title: messages.ovenFloor.stop.stoppedNow(format.list(places)), lateRoutes };
  }
  const cartLate = lateCart && ovenNight.cartLate(text.cart(lateCart.number), format.duration(lateCart.minutes));
  const [firstLate, ...othersLate] = lateRoutes;
  if (firstLate) {
    const stopped = ovenStoppedMinutes(floor);
    const total = stopped > 0 ? stopText.total(format.duration(stopped)) : undefined;
    const note = cartLate ? `${cartLate}.` : total;
    if (othersLate.length === 0) return { title: firstLate, note };
    return { title: messages.ovenFloor.routesLate(lateRoutes.length), note, lateRoutes };
  }
  if (cartLate) return { title: cartLate, note: text.allInTime };
  if (run.stage === "produced") return { title: messages.ovenFloor.allBaked };
  if (!carts.some(waitsForTheOven)) return { title: messages.ovenFloor.allBaked, note: text.allInTime };
  const canStillChange = !hasOvenStarted(floor);
  if (canStillChange && program.missingMinutes > 0) {
    return { title: text.doesNotFit(format.duration(program.missingMinutes)), note: text.fewerOrStart };
  }
  const missing = missingCarts(program, plant);
  if (canStillChange && missing > 0) {
    return { title: ovenNight.missingCarts(missing), note: ovenNight.cartsInUse(carts.length, plant.carts) };
  }
  const start = describeStart(localization, night);
  const isBaking = now >= program.startsAt && carts.some(({ bakedAt }) => bakedAt !== null);
  const title = isBaking ? messages.ovenFloor.onTime : text.startsAt(format.time(program.startsAt));
  if (run.stage === "open") return { title, note: joined(start, text.beforePicking) };
  const overdue = overdueRecords(run, carts, floor, now);
  if (!overdue) return { title, note: joined(start, text.allInTime) };
  return { title, note: joined(!overdue.isNothingWritten && start, describeOverdue(localization, overdue)) };
}

function describeOverdue(
  { messages, format }: Localization,
  { step, carts, since, isNothingWritten }: OverdueRecords,
): string {
  const text = messages.ovenFloor.records;
  const time = format.time(since);
  if (step === "dough") return joined(isNothingWritten && text.nothingWritten, text.doughLate(carts, time));
  return isNothingWritten ? text.nothingWritten : text.bakedLate(carts, time);
}

function describeStart(
  { messages, format }: Localization,
  { products, program, carts, plant, now }: OvenNight,
): string | undefined {
  const text = messages.shopFloor.ovenNight;
  const start = nightStart(program, products, plant);
  if (!start || now > start.ovenOnAt) return undefined;
  const ovenOnAt = format.time(start.ovenOnAt);
  const hasDough = carts.some(({ doughAt }) => doughAt !== null);
  return hasDough ? text.turnOn(ovenOnAt) : text.start(format.time(start.firstDoughAt), ovenOnAt);
}

export function groupedByDestination(
  localization: Localization,
  carts: readonly CartOnTheFloor[],
  plant: Plant,
): { title: string; carts: CartOnTheFloor[] }[] {
  const groups: { title: string; carts: CartOnTheFloor[] }[] = [];
  for (const entry of carts) {
    const title = describeCartDestination(localization, entry.cart, plant);
    const last = groups.at(-1);
    if (last?.title === title) last.carts.push(entry);
    else groups.push({ title, carts: [entry] });
  }
  return groups;
}

function joined(...sentences: (string | false | undefined)[]): string {
  return sentences.filter(Boolean).join(" ");
}
