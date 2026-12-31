import { PICKUP, type Route } from "@/domain/plant";
import type { Localization } from "./localization";

export function describeRoute({ messages, format }: Localization, route: Route, routes: readonly Route[]): string {
  const text = messages.shopFloor.routes;
  if (route.id === PICKUP) return text.pickup;
  const time = format.time(route.leavesAt);
  return sharesItsHour(route, routes) ? text.nameOfSameHour(numberOf(route, routes), time) : text.name(time);
}

export function describeRouteShortly({ messages, format }: Localization, route: Route, routes: readonly Route[]) {
  if (route.id === PICKUP) return messages.shopFloor.routes.pickupShort;
  const time = format.time(route.leavesAt);
  return sharesItsHour(route, routes) ? messages.shopFloor.plant.routeChoice(numberOf(route, routes), time) : time;
}

function numberOf({ id }: Route, routes: readonly Route[]): number {
  return routes.findIndex((route) => route.id === id) + 1;
}

function sharesItsHour({ id, leavesAt }: Route, routes: readonly Route[]): boolean {
  return routes.some((route) => route.id !== id && route.id !== PICKUP && route.leavesAt === leavesAt);
}
