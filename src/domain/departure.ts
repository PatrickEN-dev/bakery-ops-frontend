import { addDays, bakeryClockOf, minutesAfterMidnightOf, type IsoDate } from "./calendar";
import { LATE_FROM_MINUTES } from "./night-clock";
import type { Departure } from "./night-floor";
import { momentOfNight } from "./past-night";
import { MINUTES_PER_DAY, nightMinutes, type Route } from "./plant";

export function clockOfDeparture({ at }: Pick<Departure, "at">): string {
  return bakeryClockOf(new Date(at));
}

export function departureOf(
  departures: readonly Departure[],
  routeId: string,
  deliveryDate: IsoDate,
): Departure | null {
  return departures.find((one) => one.routeId === routeId && one.deliveryDate === deliveryDate) ?? null;
}

export function leavingAt(departure: Departure, clock: string): Departure {
  const minutes = nightMinutes(clock);
  if (minutes === null || clock === clockOfDeparture(departure)) return departure;
  return { ...departure, at: momentOfNight(addDays(departure.deliveryDate, -1), minutes) };
}

export function deliveriesUnderWay(deliveryDates: readonly IsoDate[], now: Date): IsoDate[] {
  const isUnderWay = (deliveryDate: IsoDate) =>
    minutesAfterMidnightOf(addDays(deliveryDate, -1), now) >= MINUTES_PER_DAY / 2;
  return deliveryDates.filter((deliveryDate, index) => index === 0 || isUnderWay(deliveryDate));
}

export function routesNotSeenLeaving(
  routes: readonly Route[],
  departures: readonly Departure[],
  deliveryDate: IsoDate,
  now: Date,
): Route[] {
  const minuteNow = minutesAfterMidnightOf(addDays(deliveryDate, -1), now);
  return routes.filter(
    ({ id, leavesAt }) => minuteNow > leavesAt + LATE_FROM_MINUTES && !departureOf(departures, id, deliveryDate),
  );
}
