import type { IsoDate } from "./calendar";
import { findById, type Product } from "./catalog";
import { ovenStopSpans, spansOfOven, type NightFloor, type StopSpan } from "./night-floor";
import { bakingOf, routesOfTheNight, routeOf, type Baking, type Plant, type Route } from "./plant";
import { unitsOf, type CustomerQuantity, type ProductionRun, type ProductQuantity } from "./production-run";

const RESERVE_MINUTES = 30;
const START_STEP_MINUTES = 10;

export type Cart = {
  number: number;
  productId: string;
  units: number;
  lines: CustomerQuantity[];
  routeId: string;
  isForNextDelivery: boolean;
  baking: Baking;
  oven: number;
  outOfTheColdAt: number;
  inAt: number;
  outAt: number;
  neededAt: number;
};

export type OvenProgram = {
  carts: Cart[];
  startsAt: number;
  endsAt: number;
  missingMinutes: number;
};

type Load = Omit<Cart, "number" | "oven" | "outOfTheColdAt" | "inAt" | "outAt">;

type Program = Omit<OvenProgram, "missingMinutes"> & { latestStart: number; spareMinutes: number };

type Need = CustomerQuantity & { route: Route; isForNextDelivery: boolean };

export function lotOf(productionDate: IsoDate, cartNumber?: number): string {
  const day = `${productionDate.slice(8)}${productionDate.slice(5, 7)}`;
  return cartNumber === undefined ? day : `${day}-${String(cartNumber).padStart(2, "0")}`;
}

export function ovenProgram(
  { deliveryDates, orders }: Pick<ProductionRun, "deliveryDates" | "orders">,
  products: readonly Product[],
  plant: Plant,
  floor?: Pick<NightFloor, "productionDate" | "stops">,
  now?: number,
): OvenProgram {
  const loads = products.flatMap((product) =>
    loadsOf(product, needsOf(orders, product.id, deliveryDates.length, plant), plant),
  );
  const hottestFirst = (a: Load, b: Load) => b.baking.celsius - a.baking.celsius;
  const byDeadline = programFrom(
    loads.toSorted((a, b) => a.neededAt - b.neededAt || forNow(a) - forNow(b) || hottestFirst(a, b)),
    plant,
  );
  const byTemperature = programFrom(
    loads.toSorted(
      (a, b) => forNow(a) - forNow(b) || leavesAtOf(a) - leavesAtOf(b) || hottestFirst(a, b) || a.neededAt - b.neededAt,
    ),
    plant,
  );
  const { carts, startsAt, endsAt, spareMinutes } =
    byTemperature.latestStart === byDeadline.latestStart ? byTemperature : byDeadline;
  const stopped = floor ? cartsAfterStops(carts, plant, ovenStopSpans(floor, now)) : carts;
  const missing = stopped.map(({ outAt, neededAt }) => outAt - Math.min(neededAt, plant.ovenUntil));
  return { carts, startsAt, endsAt, missingMinutes: Math.max(0, -spareMinutes, ...missing) };
}

export function cartsAfterStops(carts: readonly Cart[], plant: Plant, stops: readonly StopSpan[]): Cart[] {
  if (stops.length === 0) return [...carts];
  const startsAt = Math.min(...carts.map(({ inAt }) => inAt));
  const freeAt = Array.from({ length: plant.ovens }, () => startsAt);
  return carts.map((cart) => {
    const choices = freeAt.map((free, index) => {
      const own = spansOfOven(stops, index + 1);
      const inAt = own.reduce((at, { from, to }) => (from <= at && at < to ? to : at), free);
      const outAt = own.reduce(
        (at, { from, to }) => (from > inAt && from < at ? at + to - from : at),
        inAt + cart.baking.minutes,
      );
      return { oven: index + 1, inAt, outAt };
    });
    const [best] = choices.toSorted((a, b) => a.inAt - b.inAt || a.oven - b.oven);
    if (!best) return cart;
    freeAt[best.oven - 1] = best.outAt + plant.changeMinutes;
    return { ...cart, ...best, outOfTheColdAt: best.inAt - cart.baking.warmUpMinutes };
  });
}

function forNow({ isForNextDelivery }: Load): number {
  return Number(isForNextDelivery);
}

function leavesAtOf({ neededAt, baking, isForNextDelivery }: Load): number {
  return isForNextDelivery ? 0 : neededAt + baking.coolingMinutes;
}

function programFrom(loads: readonly Load[], plant: Plant): Program {
  const earliest = schedule(loads, plant, plant.ovenFrom);
  const spareForRoutes = Math.min(...earliest.map(({ neededAt, outAt }) => neededAt - outAt));
  const spareToClose = Math.min(...earliest.map(({ outAt }) => plant.ovenUntil - outAt));
  const latestWait = Math.min(spareForRoutes - RESERVE_MINUTES, spareToClose);
  const latestStart = plant.ovenFrom + Math.floor(latestWait / START_STEP_MINUTES) * START_STEP_MINUTES;
  const startsAt = loads.length === 0 ? plant.ovenFrom : Math.max(plant.ovenFrom, latestStart);
  const carts = schedule(loads, plant, startsAt);
  return {
    carts,
    startsAt,
    endsAt: Math.max(startsAt, ...carts.map(({ outAt }) => outAt)),
    latestStart,
    spareMinutes: Math.min(spareForRoutes, spareToClose),
  };
}

export function cartsNeeded(
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
  plant: Plant,
): number {
  return products.reduce((carts, product) => {
    const baking = bakingOf(plant, product);
    return baking ? carts + Math.ceil(unitsOf(quantities, product.id) / baking.unitsPerCart) : carts;
  }, 0);
}

export function missingCarts({ carts }: Pick<OvenProgram, "carts">, plant: Pick<Plant, "carts">): number {
  return Math.max(0, carts.length - plant.carts);
}

export function lateRoutes(carts: readonly Cart[], plant: Plant): { route: Route; minutes: number }[] {
  const routes = routesOfTheNight(plant);
  return routes.flatMap((route) => {
    const own = carts.filter(
      ({ lines, isForNextDelivery }) =>
        !isForNextDelivery && lines.some(({ customerId }) => routeOf(plant, customerId).id === route.id),
    );
    const minutes = Math.max(
      0,
      ...own.map(({ outAt, neededAt, routeId }) => {
        const leavesLater = route.leavesAt - findById(routes, routeId).leavesAt;
        return outAt - neededAt - leavesLater;
      }),
    );
    return minutes > 0 ? [{ route, minutes }] : [];
  });
}

function ovenMinutes(quantities: readonly ProductQuantity[], products: readonly Product[], plant: Plant): number {
  const total = products.reduce((minutes, product) => {
    const baking = bakingOf(plant, product);
    const units = unitsOf(quantities, product.id);
    return baking ? minutes + Math.ceil(units / baking.unitsPerCart) * (baking.minutes + plant.changeMinutes) : minutes;
  }, 0);
  return Math.ceil(total / plant.ovens);
}

export function missingOvenMinutes(
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
  plant: Plant,
): number {
  return Math.max(0, ovenMinutes(quantities, products, plant) - (plant.ovenUntil - plant.ovenFrom));
}

function needsOf(orders: readonly CustomerQuantity[], productId: string, deliveries: number, plant: Plant): Need[] {
  const ofTheProduct = orders.filter((order) => order.productId === productId && order.units > 0);
  const parts = ofTheProduct.flatMap(({ customerId, units }) => {
    const route = routeOf(plant, customerId);
    const first = Math.ceil(units / deliveries);
    const need = { customerId, productId, route };
    return [
      { ...need, units: first, isForNextDelivery: false },
      { ...need, units: units - first, isForNextDelivery: true },
    ].filter((part) => part.units > 0);
  });
  return parts.toSorted(
    (a, b) => Number(a.isForNextDelivery) - Number(b.isForNextDelivery) || a.route.leavesAt - b.route.leavesAt,
  );
}

function loadsOf(product: Product, needs: readonly Need[], plant: Plant): Load[] {
  const baking = bakingOf(plant, product);
  if (!baking) return [];
  const loads: Load[] = [];
  for (const { route, isForNextDelivery, units, customerId, productId } of needs) {
    let left = units;
    while (left > 0) {
      let load = loads.at(-1);
      if (!load || load.units === baking.unitsPerCart) {
        const neededAt = isForNextDelivery
          ? plant.ovenUntil
          : route.leavesAt - baking.coolingMinutes - plant.packingMinutes - plant.loadingMinutes;
        load = { productId, units: 0, lines: [], routeId: route.id, isForNextDelivery, baking, neededAt };
        loads.push(load);
      }
      const placed = Math.min(left, baking.unitsPerCart - load.units);
      load.units += placed;
      load.lines.push({ customerId, productId, units: placed });
      left -= placed;
    }
  }
  return loads;
}

function schedule(loads: readonly Load[], plant: Plant, startsAt: number): Cart[] {
  const freeAt = Array.from({ length: plant.ovens }, () => startsAt);
  return loads.map((load, index) => {
    const inAt = Math.min(...freeAt);
    const oven = freeAt.indexOf(inAt);
    const outAt = inAt + load.baking.minutes;
    freeAt[oven] = outAt + plant.changeMinutes;
    return {
      ...load,
      number: index + 1,
      oven: oven + 1,
      inAt,
      outAt,
      outOfTheColdAt: inAt - load.baking.warmUpMinutes,
    };
  });
}
