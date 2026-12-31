import { bakeryClockOf, type IsoDate } from "./calendar";
import type { Departure } from "./night-floor";
import { nightMinutes } from "./plant";

const MILLISECONDS_PER_MINUTE = 60_000;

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
  const before = nightMinutes(clockOfDeparture(departure));
  const after = nightMinutes(clock);
  if (before === null || after === null) return departure;
  const moved = Date.parse(departure.at) + (after - before) * MILLISECONDS_PER_MINUTE;
  return { ...departure, at: new Date(moved).toISOString() };
}
