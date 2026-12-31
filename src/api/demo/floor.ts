import { ApiError } from "@/api/api-error";
import type { RecordReading, SaveBreadLoss, SaveOvenStop, SavePlant, UndoReading } from "@/api/bakery-api";
import {
  cartStatus,
  lostUnitsOf,
  MAX_CELSIUS,
  MAX_STOP_MINUTES,
  type BreadLoss,
  type CartRecord,
  type NightFloor,
} from "@/domain/night-floor";
import { ovenProgram, type Cart } from "@/domain/oven-program";
import { isPlantLocked, MINUTES_PER_DAY, type Plant } from "@/domain/plant";
import { catalogOfNight, MAX_UNITS, unitsOf } from "@/domain/production-run";
import {
  currentCatalog,
  currentRun,
  idsOf,
  requireCurrentRun,
  requireKnown,
  requireWholeNumber,
  type DemoState,
} from "./demo-state";

const MAX_IN_THE_PLANT = 1_000;

export function emptyFloor(productionDate: string): NightFloor {
  return { productionDate, carts: [], losses: [], stops: [], coldRoom: [], departures: [], signatures: [] };
}

export function recordReading(state: DemoState, command: RecordReading, at: string): DemoState {
  const { cartNumber, step, celsius } = command;
  const cart = requireWorkingCart(state, command);
  requireWholeNumber(celsius, MAX_CELSIUS);
  const record = recordOf(state, cartNumber);
  if (cartStatus(record, cart.baking).next !== step) throw new ApiError("stale-values");
  return withCart(state, { cartNumber, readings: [...record.readings, { step, celsius, at }] });
}

export function undoReading(state: DemoState, command: UndoReading): DemoState {
  requireWorkingCart(state, command);
  const { cartNumber, readings } = recordOf(state, command.cartNumber);
  if (readings.length !== command.readings) throw new ApiError("stale-values");
  return withCart(state, { cartNumber, readings: readings.slice(0, -1) });
}

export function saveBreadLoss(state: DemoState, { productionDate, before, after }: SaveBreadLoss): DemoState {
  requireCurrentRun(state, productionDate);
  if (state.run.stage === "open") throw new ApiError("stage-out-of-order");
  if (state.run.stage !== "picked") throw new ApiError("run-locked");
  const id = before?.id ?? after?.id;
  const stored = state.floor.losses.find((loss) => loss.id === id) ?? null;
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const others = state.floor.losses.filter((loss) => loss.id !== id);
  if (after) requireLossOfTheNight(state, after, others);
  return { ...state, floor: { ...state.floor, losses: after ? [...others, after] : others } };
}

export function saveOvenStop(state: DemoState, { productionDate, before, after }: SaveOvenStop): DemoState {
  requireCurrentRun(state, productionDate);
  if (state.run.stage === "open") throw new ApiError("stage-out-of-order");
  const id = before?.id ?? after?.id;
  const stored = state.floor.stops.find((stop) => stop.id === id) ?? null;
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  if (after && after.minutes !== null) requireWholeNumber(after.minutes, MAX_STOP_MINUTES);
  const others = state.floor.stops.filter((stop) => stop.id !== id);
  return { ...state, floor: { ...state.floor, stops: after ? [...others, after] : others } };
}

export function savePlant(state: DemoState, { before, after }: SavePlant): DemoState {
  if (isPlantLocked(state.run, state.floor)) throw new ApiError("night-started");
  if (JSON.stringify(state.plant) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const { ovens, carts, ovenFrom, ovenUntil, changeMinutes, warmUpMinutes, coolingMinutes, packingMinutes } = after;
  for (const value of [
    ovens,
    carts,
    changeMinutes,
    warmUpMinutes,
    coolingMinutes,
    packingMinutes,
    after.loadingMinutes,
  ]) {
    requireWholeNumber(value, MAX_IN_THE_PLANT);
  }
  if (ovens < 1 || after.mixerGrams < 1 || ovenUntil <= ovenFrom) throw new ApiError("incomplete-item");
  for (const { unitsPerCart, minutes } of Object.values(after.baking)) {
    requireWholeNumber(unitsPerCart, MAX_UNITS);
    requireWholeNumber(minutes, MAX_IN_THE_PLANT);
    if (unitsPerCart < 1 || minutes < 1) throw new ApiError("incomplete-item");
  }
  requireValidRoutes(state, after);
  return { ...state, plant: after };
}

function requireValidRoutes({ plant, catalogItems }: DemoState, { routes }: Plant): void {
  const stopsOf = (all: Plant["routes"]) => all.flatMap(({ customerIds }) => customerIds);
  requireKnown(idsOf(routes), idsOf(routes));
  requireKnown(stopsOf(routes), [...idsOf(catalogItems.customers), ...stopsOf(plant.routes)]);
  for (const { leavesAt } of routes) requireWholeNumber(leavesAt, 2 * MINUTES_PER_DAY);
}

function requireLossOfTheNight(state: DemoState, loss: BreadLoss, others: readonly BreadLoss[]): void {
  requireWholeNumber(loss.units, MAX_UNITS);
  if (loss.units === 0) throw new ApiError("incomplete-item");
  const ordered = unitsOf(currentRun(state).orders, loss.productId);
  if (loss.units + lostUnitsOf(others, loss.productId) > ordered) throw new ApiError("invalid-number");
}

function requireWorkingCart(state: DemoState, command: { productionDate: string; cartNumber: number }): Cart {
  requireCurrentRun(state, command.productionDate);
  const { stage } = state.run;
  if (stage === "open" || stage === "dispatched") throw new ApiError("stage-out-of-order");
  const { products } = catalogOfNight(state.run, currentCatalog(state));
  const cart = ovenProgram(currentRun(state), products, state.plant).carts.find(
    ({ number }) => number === command.cartNumber,
  );
  if (!cart) throw new ApiError("unknown-item");
  return cart;
}

function recordOf({ floor }: DemoState, cartNumber: number): CartRecord {
  return floor.carts.find((record) => record.cartNumber === cartNumber) ?? { cartNumber, readings: [] };
}

function withCart(state: DemoState, record: CartRecord): DemoState {
  const others = state.floor.carts.filter(({ cartNumber }) => cartNumber !== record.cartNumber);
  return { ...state, floor: { ...state.floor, carts: [...others, record] } };
}
