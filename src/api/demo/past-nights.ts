import { coveredDeliveries, previousProductionDate, type IsoDate } from "@/domain/calendar";
import type { PastNight } from "@/domain/past-night";
import { isOfTheNight } from "@/domain/special-order";
import { currentRun, type DemoState } from "./demo-state";
import { fictionalNights } from "./fictional-nights";

const NIGHTS_ALWAYS_KNOWN = 14;
const NIGHTS_KEPT = 90;

export function closedNights(state: DemoState): PastNight[] {
  const { floor, plant, specialOrders } = state;
  const run = currentRun(state);
  if (run.stage !== "dispatched") return state.pastNights;
  const booked = specialOrders.filter((order) => isOfTheNight(order, run));
  const tonight = { run: withProductsOfTheNight(run), floor, plant, specialOrders: booked };
  return [...state.pastNights, tonight].slice(-NIGHTS_KEPT);
}

export function pastNights(state: DemoState): PastNight[] {
  const closed = closedNights(state);
  const closedDates = closed.map(({ run }) => run.productionDate);
  const coveredDates = [...closed.map(({ run }) => run), state.run].flatMap(({ deliveryDates }) => deliveryDates);
  const others = nightsBefore(state.run.productionDate, NIGHTS_ALWAYS_KNOWN)
    .filter((productionDate) => !closedDates.includes(productionDate))
    .map((productionDate) => ({
      productionDate,
      deliveryDates: coveredDeliveries(productionDate).filter((date) => !coveredDates.includes(date)),
    }))
    .filter(({ deliveryDates }) => deliveryDates.length > 0);
  return [...fictionalNights(others, state.startedOn), ...closed].toSorted((a, b) =>
    a.run.productionDate.localeCompare(b.run.productionDate),
  );
}

function withProductsOfTheNight(run: PastNight["run"]): PastNight["run"] {
  const used = new Set(
    [...run.orders, ...run.produced].filter(({ units }) => units > 0).map(({ productId }) => productId),
  );
  const isUsed = ({ productId }: { productId: string }) => used.has(productId);
  return {
    ...run,
    orders: run.orders.filter(isUsed),
    recipes: run.recipes.filter(isUsed),
    produced: run.produced.filter(isUsed),
    dispatched: run.dispatched.filter(isUsed),
  };
}

function nightsBefore(date: IsoDate, count: number): IsoDate[] {
  if (count === 0) return [];
  const previous = previousProductionDate(date);
  return [previous, ...nightsBefore(previous, count - 1)];
}
