import { coveredDeliveries, type IsoDate } from "./calendar";
import type { Product } from "./catalog";
import { stoppedMinutesAfter, type NightFloor } from "./night-floor";
import { bakingOf, routesOfTheNight, routeOf, type Baking, type Plant, type Route } from "./plant";
import type { CustomerQuantity, ProductionRun, ProductQuantity } from "./production-run";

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

type Need = CustomerQuantity & { route: Route; isForNextDelivery: boolean };

export function lotOf(productionDate: IsoDate, cartNumber?: number): string {
  const day = `${productionDate.slice(8)}${productionDate.slice(5, 7)}`;
  return cartNumber === undefined ? day : `${day}-${String(cartNumber).padStart(2, "0")}`;
}

export function ovenProgram(
  { productionDate, orders }: Pick<ProductionRun, "productionDate" | "orders">,
  products: readonly Product[],
  plant: Plant,
  floor?: Pick<NightFloor, "productionDate" | "stops">,
): OvenProgram {
  const deliveries = coveredDeliveries(productionDate).length;
  const loads = products
    .flatMap((product) => loadsOf(product, needsOf(orders, product.id, deliveries, plant), plant))
    .toSorted(
      (a, b) =>
        a.neededAt - b.neededAt ||
        Number(a.isForNextDelivery) - Number(b.isForNextDelivery) ||
        b.baking.celsius - a.baking.celsius,
    );
  const earliest = schedule(loads, plant, plant.ovenFrom);
  const spareForRoutes = Math.min(...earliest.map(({ neededAt, outAt }) => neededAt - outAt));
  const spareToClose = Math.min(...earliest.map(({ outAt }) => plant.ovenUntil - outAt));
  const latestWait = Math.min(spareForRoutes - RESERVE_MINUTES, spareToClose);
  const wait = Math.max(0, Math.floor(latestWait / START_STEP_MINUTES) * START_STEP_MINUTES);
  const startsAt = plant.ovenFrom + (loads.length === 0 ? 0 : wait);
  const stopped = floor ? stoppedMinutesAfter(startsAt, floor) : 0;
  const missingMinutes = loads.length === 0 ? 0 : Math.max(0, stopped - Math.min(spareForRoutes, spareToClose));
  const carts = schedule(loads, plant, startsAt);
  return {
    carts,
    startsAt,
    endsAt: Math.max(startsAt, ...carts.map(({ outAt }) => outAt)),
    missingMinutes,
  };
}

export function missingCarts({ carts }: Pick<OvenProgram, "carts">, plant: Pick<Plant, "carts">): number {
  return Math.max(0, carts.length - plant.carts);
}

export function lateRoutes(carts: readonly Cart[], plant: Plant): { route: Route; minutes: number }[] {
  return routesOfTheNight(plant).flatMap((route) => {
    const own = carts.filter(({ routeId, isForNextDelivery }) => routeId === route.id && !isForNextDelivery);
    const minutes = Math.max(0, ...own.map(({ outAt, neededAt }) => outAt - neededAt));
    return minutes > 0 ? [{ route, minutes }] : [];
  });
}

export function ovenMinutes(
  quantities: readonly ProductQuantity[],
  products: readonly Product[],
  plant: Plant,
): number {
  const total = products.reduce((minutes, product) => {
    const baking = bakingOf(plant, product);
    const units = quantities.reduce((sum, line) => (line.productId === product.id ? sum + line.units : sum), 0);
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
    return { ...load, number: index + 1, oven: oven + 1, inAt, outAt, outOfTheColdAt: inAt - plant.warmUpMinutes };
  });
}
