import type { NightPlan } from "./bake-nights";
import { minutesAfterMidnightOf } from "./calendar";
import { cartsOnTheFloor, waitsForTheOven, type CartOnTheFloor } from "./carts-on-the-floor";
import type { Catalog } from "./catalog";
import { routesWithStops, shipment } from "./delivery-note";
import { deliveriesUnderWay, departureOf, routesNotSeenLeaving } from "./departure";
import {
  coolingCarts,
  hasNothingWritten,
  minutesWithoutColdReading,
  nightDelay,
  overdueRecords,
  type NightDelay,
  type OverdueRecords,
} from "./night-clock";
import {
  badRooms,
  heldCarts,
  isNightWorking,
  openStops,
  ovenStoppedMinutes,
  type HeldCart,
  type NightFloor,
  type NightStop,
  type RoomReading,
} from "./night-floor";
import { ovenProgram, type OvenProgram } from "./oven-program";
import type { PastNight } from "./past-night";
import type { Plant, Route } from "./plant";
import { catalogOfNight, type ProductionRun } from "./production-run";

export type OvenInput = NightPlan & {
  catalog: Pick<Catalog, "products" | "ingredients">;
  plant: Plant;
  floor: NightFloor;
};

type FloorInput = OvenInput & { nights: readonly PastNight[]; now: Date };

export type FloorAttention =
  | { kind: "stopped"; stops: NightStop[]; ovens: number }
  | {
      kind: "route-late";
      route: Route;
      minutes: number;
      others: number;
      routes: Route[];
      cart: NightDelay["cart"];
      stoppedMinutes: number;
      isOvenStopped: boolean;
    }
  | ({ kind: "nothing-written" } & Pick<OverdueRecords, "since" | "isNothingWritten">)
  | ({ kind: "dough-late" } & Pick<OverdueRecords, "since" | "carts">)
  | { kind: "not-seen-leaving"; waiting: Route[]; routes: Route[] }
  | { kind: "carts-held"; carts: HeldCart[] }
  | { kind: "rooms"; readings: RoomReading[] }
  | { kind: "packing"; count: number; oldestMinutes: number; isTooLong: boolean; hasNoFreeRack: boolean }
  | { kind: "cold-room-unread"; minutes: number };

type NightOnTheFloor = { run: ProductionRun; carts: CartOnTheFloor[]; minuteNow: number };

export function programOfTonight({ run, catalog, plant, floor }: OvenInput): OvenProgram {
  return ovenProgram(run, catalogOfNight(run, catalog).products, plant, floor);
}

export function floorAttention(input: FloorInput): FloorAttention[] {
  const { run, plant, floor, now } = input;
  if (run.stage === "open") return laterRoutesToMark(input);
  const minuteNow = minutesAfterMidnightOf(run.productionDate, now);
  const carts = cartsOnTheFloor(programOfTonight(input).carts, floor, plant, minuteNow);
  if (!isNightWorking(run)) return routesToMark(input, carts, []);
  const night = { run, carts, minuteNow };
  const { cart, routes } = nightDelay(run, carts, plant, floor, minuteNow);
  const stops = openStops(floor);
  const held = heldCarts(
    carts.map(({ plan }) => plan),
    floor,
  );
  const readings = badRooms(floor);
  return [
    ...(stops.length > 0 ? [{ kind: "stopped" as const, stops, ovens: plant.ovens }] : []),
    ...lateRoutesOf({ cart, routes }, input),
    ...routesToMark(input, carts, routes),
    ...(haveRoutesLeft(input) ? [] : recordsToWrite(night, floor)),
    ...(held.length > 0 ? [{ kind: "carts-held" as const, carts: held }] : []),
    ...(readings.length > 0 ? [{ kind: "rooms" as const, readings }] : []),
    ...breadToPack(night, plant),
    ...(readings.some(({ room }) => room === "cold-room") ? [] : coldRoomToRead(night, floor)),
  ];
}

function lateRoutesOf({ cart, routes }: NightDelay, { plant, floor }: FloorInput): FloorAttention[] {
  const [first, ...others] = routes;
  if (!first) return [];
  return [
    {
      kind: "route-late",
      ...first,
      others: others.length,
      routes: plant.routes,
      cart,
      stoppedMinutes: ovenStoppedMinutes(floor),
      isOvenStopped: openStops(floor).some(({ area }) => area === "oven"),
    },
  ];
}

function recordsToWrite({ run, carts, minuteNow }: NightOnTheFloor, floor: NightFloor): FloorAttention[] {
  const overdue = overdueRecords(run, carts, floor, minuteNow);
  if (!overdue) return [];
  const { step, since, isNothingWritten, carts: count } = overdue;
  return isNothingWritten || step === "baked"
    ? [{ kind: "nothing-written", since, isNothingWritten }]
    : [{ kind: "dough-late", since, carts: count }];
}

function routesToMark(
  { run, plant, floor, now }: FloorInput,
  carts: readonly CartOnTheFloor[],
  late: NightDelay["routes"],
): FloorAttention[] {
  const isLate = ({ id }: Route) => late.some(({ route }) => route.id === id);
  const isReady = (route: Route) => run.stage !== "picked" || hasNothingWritten(carts) || isPacked(route, carts);
  const deliveryDate = deliveriesUnderWay(run.deliveryDates, now).at(-1);
  if (deliveryDate === undefined) return [];
  const leaving = routesOfTonight(run, plant).filter((route) => isReady(route) && !isLate(route));
  return notSeenLeaving(routesNotSeenLeaving(leaving, floor.departures, deliveryDate, now), plant);
}

function haveRoutesLeft({ run, plant, floor }: FloorInput): boolean {
  const [deliveryDate] = run.deliveryDates;
  const routes = routesOfTonight(run, plant);
  return (
    deliveryDate !== undefined &&
    routes.length > 0 &&
    routes.every(({ id }) => departureOf(floor.departures, id, deliveryDate) !== null)
  );
}

function routesOfTonight(run: ProductionRun, plant: Plant): Route[] {
  return routesWithStops(plant, shipment(run, {}));
}

function laterRoutesToMark({ run, nights, now }: FloorInput): FloorAttention[] {
  const nightBefore = nights.findLast((night) => night.run.productionDate < run.productionDate);
  if (!nightBefore) return [];
  const { plant, floor } = nightBefore;
  const deliveryDate = deliveriesUnderWay(nightBefore.run.deliveryDates, now).slice(1).at(-1);
  if (deliveryDate === undefined) return [];
  const leaving = routesWithStops(plant, nightBefore.run.dispatched);
  return notSeenLeaving(routesNotSeenLeaving(leaving, floor.departures, deliveryDate, now), plant);
}

function notSeenLeaving(waiting: Route[], { routes }: Plant): FloorAttention[] {
  return waiting.length > 0 ? [{ kind: "not-seen-leaving", waiting, routes }] : [];
}

function isPacked({ customerIds }: Route, carts: readonly CartOnTheFloor[]): boolean {
  const own = carts.filter(
    ({ cart, isLost }) =>
      !cart.isForNextDelivery && !isLost && cart.lines.some(({ customerId }) => customerIds.includes(customerId)),
  );
  return own.length > 0 && own.every(({ status }) => status.next === null);
}

function breadToPack({ run, carts, minuteNow }: NightOnTheFloor, plant: Plant): FloorAttention[] {
  const cooling = run.stage === "picked" ? coolingCarts(carts, plant, minuteNow) : null;
  if (!cooling) return [];
  const { count, oldestMinutes, isTooLong, freeRacks } = cooling;
  const hasNoFreeRack = freeRacks === 0 && carts.some(waitsForTheOven);
  return isTooLong || hasNoFreeRack ? [{ kind: "packing", count, oldestMinutes, isTooLong, hasNoFreeRack }] : [];
}

function coldRoomToRead({ run, carts, minuteNow }: NightOnTheFloor, floor: NightFloor): FloorAttention[] {
  const minutes = run.stage === "picked" ? minutesWithoutColdReading(carts, floor, minuteNow) : null;
  return minutes === null ? [] : [{ kind: "cold-room-unread", minutes }];
}
