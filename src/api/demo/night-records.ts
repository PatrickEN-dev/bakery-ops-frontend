import { ApiError } from "@/api/api-error";
import type { DecideHeldBread, RecordCleaning, SaveDeparture } from "@/api/bakery-api";
import { deliveriesUnderWay, departureOf } from "@/domain/departure";
import type { NightFloor } from "@/domain/night-floor";
import { idsOf, requireCurrentRun, requireKnown, requirePersonName, type DemoState } from "./demo-state";

export function decideHeldBread(state: DemoState, command: DecideHeldBread, at: string): DemoState {
  const { productionDate, lossId, before, after } = command;
  const isTonight = state.run.productionDate === productionDate;
  if (isTonight && state.run.stage === "picked") throw new ApiError("stage-out-of-order");
  const floor = isTonight
    ? state.floor
    : state.pastNights.find(({ run }) => run.productionDate === productionDate)?.floor;
  const held = floor?.losses.find(({ id, destination }) => id === lossId && destination === "held");
  if (!floor || !held) throw new ApiError("unknown-item");
  if ((held.decision?.outcome ?? null) !== before) throw new ApiError("stale-values");
  const decided = { ...held, decision: after ? { outcome: after, at } : undefined };
  const losses = floor.losses.map((loss) => (loss === held ? decided : loss));
  return withFloor(state, { ...floor, losses });
}

export function saveDeparture(state: DemoState, command: SaveDeparture, now: Date): DemoState {
  const { productionDate, before, after } = command;
  const night = [state, ...state.pastNights].find(({ run }) => run.productionDate === productionDate);
  if (!night) throw new ApiError("stale-run");
  const { run, floor, plant } = night;
  if (run.stage === "open") throw new ApiError("stage-out-of-order");
  const written = before ?? after;
  if (!written) throw new ApiError("unknown-item");
  const { routeId, deliveryDate } = written;
  const stored = departureOf(floor.departures, routeId, deliveryDate);
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  if (after) {
    requireKnown([after.routeId], idsOf(plant.routes));
    requireKnown([after.deliveryDate], deliveriesUnderWay(run.deliveryDates, now));
    requirePersonName(after.driver);
    const isAnother = after.routeId !== routeId || after.deliveryDate !== deliveryDate;
    if (isAnother || Number.isNaN(Date.parse(after.at))) throw new ApiError("unknown-item");
  }
  const others = floor.departures.filter((departure) => departure !== stored);
  return withFloor(state, { ...floor, departures: after ? [...others, after] : others });
}

export function recordCleaning(state: DemoState, command: RecordCleaning, at: string): DemoState {
  const { productionDate, area, isDone } = command;
  requireCurrentRun(state, productionDate);
  if (state.run.stage !== "dispatched") throw new ApiError("stage-out-of-order");
  const { cleaning } = state.floor;
  const others = cleaning.filter((entry) => entry.area !== area);
  const wasDone = others.length < cleaning.length;
  if (wasDone === isDone) throw new ApiError("stale-values");
  return { ...state, floor: { ...state.floor, cleaning: isDone ? [...others, { area, at }] : others } };
}

function withFloor(state: DemoState, floor: NightFloor): DemoState {
  if (floor.productionDate === state.run.productionDate) return { ...state, floor };
  const pastNights = state.pastNights.map((night) =>
    night.run.productionDate === floor.productionDate ? { ...night, floor } : night,
  );
  return { ...state, pastNights };
}
