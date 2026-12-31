import { ApiError } from "@/api/api-error";
import type {
  RecordColdRoom,
  RecordReading,
  SaveBreadLoss,
  SaveOvenStop,
  SavePlant,
  UndoColdRoom,
  UndoReading,
} from "@/api/bakery-api";
import {
  cartStatus,
  destinationsFor,
  isNightWorking,
  LOSS_CAUSES,
  lostUnitsOf,
  lostUnitsOfCart,
  MAX_CELSIUS,
  MAX_STOP_MINUTES,
  openStop,
  STOP_CAUSES,
  type BreadLoss,
  type CartRecord,
  type NightFloor,
  type OvenStop,
} from "@/domain/night-floor";
import { ovenProgram, type Cart } from "@/domain/oven-program";
import {
  isPlantLocked,
  MAX_COLD_REST_HOURS,
  MAX_MIXER_GRAMS,
  MAX_OVEN_CELSIUS,
  MINUTES_PER_DAY,
  SMALLEST_MIXER_GRAMS,
  type Plant,
} from "@/domain/plant";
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
  return {
    productionDate,
    carts: [],
    losses: [],
    stops: [],
    coldRoom: [],
    departures: [],
    signatures: [],
    cleaning: [],
  };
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

export function recordColdRoom(state: DemoState, { productionDate, celsius }: RecordColdRoom, at: string): DemoState {
  requireWorkingNight(state, productionDate);
  requireWholeNumber(celsius, MAX_CELSIUS);
  return withColdRoom(state, [...state.floor.coldRoom, { celsius, at }]);
}

export function undoColdRoom(state: DemoState, { productionDate, readings }: UndoColdRoom): DemoState {
  requireWorkingNight(state, productionDate);
  const { coldRoom } = state.floor;
  if (readings === 0 || coldRoom.length !== readings) throw new ApiError("stale-values");
  return withColdRoom(state, coldRoom.slice(0, -1));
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
  const others = state.floor.stops.filter((stop) => stop.id !== id);
  if (after) requireStopOfTheNight(after, others);
  return { ...state, floor: { ...state.floor, stops: after ? [...others, after] : others } };
}

export function savePlant(state: DemoState, { before, after }: SavePlant): DemoState {
  if (isPlantLocked(state.run, state.floor)) throw new ApiError("night-started");
  if (JSON.stringify(state.plant) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const { ovens, carts, ovenFrom, ovenUntil, changeMinutes, mixingMinutes, warmUpMinutes, heatingMinutes } = after;
  for (const value of [
    ovens,
    carts,
    changeMinutes,
    mixingMinutes,
    warmUpMinutes,
    heatingMinutes,
    after.packingMinutes,
    after.loadingMinutes,
  ]) {
    requireWholeNumber(value, MAX_IN_THE_PLANT);
  }
  for (const hour of [ovenFrom, ovenUntil, after.pickupAt]) requireWholeNumber(hour, 2 * MINUTES_PER_DAY);
  requireWholeNumber(after.mixerGrams, MAX_MIXER_GRAMS);
  requireWholeNumber(after.mixerFriction, MAX_CELSIUS);
  requireWholeNumber(after.coldRestHours, MAX_COLD_REST_HOURS);
  if (ovens < 1 || carts < 1 || after.mixerGrams < SMALLEST_MIXER_GRAMS || ovenUntil <= ovenFrom)
    throw new ApiError("incomplete-item");
  for (const { unitsPerCart, minutes, celsius, coolingMinutes } of Object.values(after.baking)) {
    requireWholeNumber(unitsPerCart, MAX_UNITS);
    requireWholeNumber(minutes, MAX_IN_THE_PLANT);
    requireWholeNumber(celsius, MAX_OVEN_CELSIUS);
    requireWholeNumber(coolingMinutes, MAX_IN_THE_PLANT);
    if (unitsPerCart < 1 || minutes < 1 || celsius < 1) throw new ApiError("incomplete-item");
  }
  requireValidRoutes(state, after);
  const ofTheCatalog = ({ shelfLifeDays, allergens }: Plant) => JSON.stringify([shelfLifeDays, allergens]);
  requireKnown(Object.keys(after.baking), [...idsOf(state.catalogItems.products), ...Object.keys(before.baking)]);
  if (ofTheCatalog(after) !== ofTheCatalog(before)) throw new ApiError("unknown-item");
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
  requireKnown([loss.cause], [...LOSS_CAUSES]);
  if (!destinationsFor(loss.cause).includes(loss.destination)) throw new ApiError("wrong-destination");
  const ordered = unitsOf(currentRun(state).orders, loss.productId);
  if (loss.units + lostUnitsOf(others, loss.productId) > ordered) throw new ApiError("invalid-number");
  if (loss.cartNumber === null) return;
  const { productId, units } = requireCart(state, loss.cartNumber);
  if (productId !== loss.productId) throw new ApiError("unknown-item");
  if (loss.units + lostUnitsOfCart(others, loss.cartNumber) > units) throw new ApiError("invalid-number");
}

function requireStopOfTheNight({ cause, startedAt, minutes }: OvenStop, others: OvenStop[]): void {
  requireKnown([cause], [...STOP_CAUSES]);
  if (Number.isNaN(Date.parse(startedAt))) throw new ApiError("unknown-item");
  if (minutes !== null) requireWholeNumber(minutes, MAX_STOP_MINUTES);
  else if (openStop({ stops: others })) throw new ApiError("stale-values");
}

function requireWorkingNight(state: DemoState, productionDate: string): void {
  requireCurrentRun(state, productionDate);
  if (!isNightWorking(state.run)) throw new ApiError("stage-out-of-order");
}

function requireWorkingCart(state: DemoState, command: { productionDate: string; cartNumber: number }): Cart {
  requireWorkingNight(state, command.productionDate);
  return requireCart(state, command.cartNumber);
}

function requireCart(state: DemoState, cartNumber: number): Cart {
  const { products } = catalogOfNight(state.run, currentCatalog(state));
  const cart = ovenProgram(currentRun(state), products, state.plant).carts.find(({ number }) => number === cartNumber);
  if (!cart) throw new ApiError("unknown-item");
  return cart;
}

function recordOf({ floor }: DemoState, cartNumber: number): CartRecord {
  return floor.carts.find((record) => record.cartNumber === cartNumber) ?? { cartNumber, readings: [] };
}

function withColdRoom(state: DemoState, coldRoom: NightFloor["coldRoom"]): DemoState {
  return { ...state, floor: { ...state.floor, coldRoom } };
}

function withCart(state: DemoState, record: CartRecord): DemoState {
  const others = state.floor.carts.filter(({ cartNumber }) => cartNumber !== record.cartNumber);
  return { ...state, floor: { ...state.floor, carts: [...others, record] } };
}
