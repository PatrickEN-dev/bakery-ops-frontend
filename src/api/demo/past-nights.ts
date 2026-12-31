import { previousProductionDate, type IsoDate } from "@/domain/calendar";
import type { PastNight } from "@/domain/past-night";
import { currentRun, type DemoState } from "./demo-state";
import { fictionalNights } from "./fictional-nights";

const NIGHTS_ALWAYS_KNOWN = 14;

export function closedNights(state: DemoState): PastNight[] {
  const { floor, plant, specialOrders } = state;
  const run = currentRun(state);
  if (run.stage !== "dispatched") return state.pastNights;
  const booked = specialOrders.map(({ id, customerName }) => ({ id, customerName }));
  return [...state.pastNights, { run, floor, plant, specialOrders: booked }];
}

export function pastNights(state: DemoState): PastNight[] {
  const closed = closedNights(state);
  const closedDates = closed.map(({ run }) => run.productionDate);
  const others = nightsBefore(state.run.productionDate, NIGHTS_ALWAYS_KNOWN).filter(
    (productionDate) => !closedDates.includes(productionDate),
  );
  return [...fictionalNights(others, state.startedOn), ...closed].toSorted((a, b) =>
    a.run.productionDate.localeCompare(b.run.productionDate),
  );
}

function nightsBefore(date: IsoDate, count: number): IsoDate[] {
  if (count === 0) return [];
  const previous = previousProductionDate(date);
  return [previous, ...nightsBefore(previous, count - 1)];
}
