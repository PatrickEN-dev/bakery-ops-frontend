import type { PastNight } from "@/domain/past-night";
import { currentRun, type DemoState } from "./demo-state";

export function pastNights(state: DemoState): PastNight[] {
  const { floor, plant, specialOrders } = state;
  const run = currentRun(state);
  if (run.stage !== "dispatched") return state.pastNights;
  const booked = specialOrders.map(({ id, customerName }) => ({ id, customerName }));
  return [...state.pastNights, { run, floor, plant, specialOrders: booked }];
}
