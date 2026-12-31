import { MINUTES_PER_DAY, MINUTES_PER_HOUR, type Route } from "./plant";

const FIRST_ROUTE_LEAVES_AT = MINUTES_PER_DAY + 5 * MINUTES_PER_HOUR;
const MINUTES_AFTER_THE_LAST_ROUTE = 30;
const NEW_ROUTE_ID = /^route-(\d+)$/;

export function withNewRoute(routes: readonly Route[]): Route[] {
  const usedNumbers = routes.map(({ id }) => Number(NEW_ROUTE_ID.exec(id)?.[1] ?? 0));
  const leavesAt =
    routes.length === 0
      ? FIRST_ROUTE_LEAVES_AT
      : Math.max(...routes.map((route) => route.leavesAt)) + MINUTES_AFTER_THE_LAST_ROUTE;
  return [...routes, { id: `route-${Math.max(0, ...usedNumbers) + 1}`, leavesAt, customerIds: [] }];
}

export function withLastStop(routes: readonly Route[], routeId: string, customerId: string): Route[] {
  return routes.map((route) => {
    const others = route.customerIds.filter((id) => id !== customerId);
    return { ...route, customerIds: route.id === routeId ? [...others, customerId] : others };
  });
}

export function withStopsSwapped(routes: readonly Route[], firstId: string, secondId: string): Route[] {
  const swapped = (id: string) => (id === firstId ? secondId : id === secondId ? firstId : id);
  return routes.map((route) => ({ ...route, customerIds: route.customerIds.map(swapped) }));
}
