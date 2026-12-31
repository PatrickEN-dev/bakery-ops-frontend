import { ApiError } from "@/api/api-error";
import type {
  RecordLeftCold,
  RecordReading,
  RecordRooms,
  SaveDough,
  SavePlant,
  SaveStop,
  UndoReading,
  UndoRooms,
} from "@/api/bakery-api";
import { MAX_PIECE_GRAMS } from "@/domain/dough";
import { doughPlan } from "@/domain/dough-plan";
import {
  cartStatus,
  causesOfStop,
  isNightWorking,
  isSamePlace,
  MAX_CELSIUS,
  MAX_STOP_MINUTES,
  openStops,
  ROOMS,
  STOP_AREAS,
  type CartRecord,
  type DoughRecord,
  type NightFloor,
  type NightStop,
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
import { catalogOfNight, MAX_UNITS } from "@/domain/production-run";
import {
  currentCatalog,
  currentRun,
  idsOf,
  requireCelsius,
  requireCurrentRun,
  requireKnown,
  requirePersonName,
  requireWholeNumber,
  type DemoState,
} from "./demo-state";

const MAX_IN_THE_PLANT = 1_000;
const MAX_PER_HOUR = 100_000;

export function emptyFloor(productionDate: string): NightFloor {
  return {
    productionDate,
    doughs: [],
    carts: [],
    losses: [],
    stops: [],
    rooms: [],
    departures: [],
    signatures: [],
    cleaning: [],
    lateOrders: [],
  };
}

export function recordReading(state: DemoState, command: RecordReading, at: string): DemoState {
  const { cartNumber, step, celsius } = command;
  const cart = requireWorkingCart(state, command);
  requireCelsius(celsius);
  const record = recordOf(state, cartNumber);
  if (cartStatus(record, cart.baking).next !== step) throw new ApiError("stale-values");
  return withCart(state, { ...record, readings: [...record.readings, { step, celsius, at }] });
}

export function undoReading(state: DemoState, command: UndoReading): DemoState {
  requireWorkingCart(state, command);
  const record = recordOf(state, command.cartNumber);
  if (record.readings.length !== command.readings) throw new ApiError("stale-values");
  return withCart(state, { ...record, readings: record.readings.slice(0, -1) });
}

export function recordLeftCold(state: DemoState, command: RecordLeftCold, at: string): DemoState {
  const { cartNumber, hasLeft } = command;
  const cart = requireWorkingCart(state, command);
  const { readings, leftColdAt } = recordOf(state, cartNumber);
  if (!cart.baking.restsInTheCold) throw new ApiError("unknown-item");
  if ((leftColdAt !== undefined) === hasLeft) throw new ApiError("stale-values");
  return withCart(state, { cartNumber, readings, leftColdAt: hasLeft ? at : undefined });
}

export function saveDough(state: DemoState, { productionDate, before, after }: SaveDough): DemoState {
  requireWorkingNight(state, productionDate);
  const written = before ?? after;
  if (!written) throw new ApiError("unknown-item");
  const { doughs } = state.floor;
  const stored = doughs.find((dough) => isSameDough(dough, written)) ?? null;
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  if (after) {
    const { products } = catalogOfNight(state.run, currentCatalog(state));
    const { carts } = ovenProgram(currentRun(state), products, state.plant);
    const isPlanned = doughPlan(carts, products, state.plant).some((dough) => isSameDough(dough, after));
    if (!isPlanned || !isSameDough(after, written) || Number.isNaN(Date.parse(after.at))) {
      throw new ApiError("unknown-item");
    }
    requireCelsius(after.celsius);
    if (after.pieceGrams !== null) requireWholeNumber(after.pieceGrams, MAX_PIECE_GRAMS);
    requirePersonName(after.by);
  }
  const others = doughs.filter((dough) => dough !== stored);
  return { ...state, floor: { ...state.floor, doughs: after ? [...others, after] : others } };
}

export function recordRooms(state: DemoState, { productionDate, readings }: RecordRooms, at: string): DemoState {
  requireWorkingNight(state, productionDate);
  if (readings.length === 0) throw new ApiError("incomplete-item");
  requireKnown(
    readings.map(({ room }) => room),
    [...ROOMS],
  );
  for (const { celsius } of readings) requireCelsius(celsius);
  const rooms = [...state.floor.rooms, ...readings.map(({ room, celsius }) => ({ room, celsius, at }))];
  return { ...state, floor: { ...state.floor, rooms } };
}

export function undoRooms(state: DemoState, { productionDate, count, readings }: UndoRooms): DemoState {
  requireWorkingNight(state, productionDate);
  const { rooms } = state.floor;
  if (count < 1 || count > readings || rooms.length !== readings) throw new ApiError("stale-values");
  return { ...state, floor: { ...state.floor, rooms: rooms.slice(0, -count) } };
}

export function saveStop(state: DemoState, { productionDate, before, after }: SaveStop): DemoState {
  requireCurrentRun(state, productionDate);
  if (state.run.stage === "open") throw new ApiError("stage-out-of-order");
  const id = before?.id ?? after?.id;
  const stored = state.floor.stops.find((stop) => stop.id === id) ?? null;
  if (JSON.stringify(stored) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const others = state.floor.stops.filter((stop) => stop.id !== id);
  if (after) requireStopOfTheNight(after, others, state.plant);
  return { ...state, floor: { ...state.floor, stops: after ? [...others, after] : others } };
}

export function savePlant(state: DemoState, { before, after }: SavePlant): DemoState {
  if (isPlantLocked(state.run, state.floor)) throw new ApiError("night-started");
  if (JSON.stringify(state.plant) !== JSON.stringify(before)) throw new ApiError("stale-values");
  const { ovens, carts, coldRoomCarts, coolingRacks, ovenFrom, ovenUntil, shapedPerHour, packedPerHour } = after;
  for (const value of [
    ovens,
    carts,
    coldRoomCarts,
    coolingRacks,
    after.changeMinutes,
    after.mixingMinutes,
    after.heatingMinutes,
    after.packingMinutes,
    after.loadingMinutes,
  ]) {
    requireWholeNumber(value, MAX_IN_THE_PLANT);
  }
  for (const value of [shapedPerHour, packedPerHour]) requireWholeNumber(value, MAX_PER_HOUR);
  for (const hour of [ovenFrom, ovenUntil, after.doughFrom, after.pickupAt])
    requireWholeNumber(hour, 2 * MINUTES_PER_DAY);
  requireWholeNumber(after.mixerGrams, MAX_MIXER_GRAMS);
  requireWholeNumber(after.mixerFriction, MAX_CELSIUS);
  const isEmpty = [ovens, carts, coldRoomCarts, coolingRacks, shapedPerHour, packedPerHour].some((value) => value < 1);
  if (isEmpty || after.mixerGrams < SMALLEST_MIXER_GRAMS || ovenUntil <= ovenFrom) {
    throw new ApiError("incomplete-item");
  }
  for (const baking of Object.values(after.baking)) {
    const { unitsPerCart, minutes, celsius, coolingMinutes } = baking;
    requireWholeNumber(baking.coldRestHours, MAX_COLD_REST_HOURS);
    requireWholeNumber(baking.warmUpMinutes, MAX_IN_THE_PLANT);
    requireWholeNumber(baking.steamSeconds, MAX_IN_THE_PLANT);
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

function requireStopOfTheNight(stop: NightStop, others: readonly NightStop[], { ovens }: Plant): void {
  const { area, oven, cause, startedAt, minutes } = stop;
  requireKnown([area], [...STOP_AREAS]);
  requireKnown([cause], [...causesOfStop(area)]);
  if (oven !== null && (area !== "oven" || !Number.isInteger(oven) || oven < 1 || oven > ovens)) {
    throw new ApiError("unknown-item");
  }
  if (Number.isNaN(Date.parse(startedAt))) throw new ApiError("unknown-item");
  if (minutes !== null) requireWholeNumber(minutes, MAX_STOP_MINUTES);
  else if (openStops({ stops: [...others] }).some((other) => isSamePlace(other, stop))) {
    throw new ApiError("stale-values");
  }
}

function requireWorkingNight(state: DemoState, productionDate: string): void {
  requireCurrentRun(state, productionDate);
  if (!isNightWorking(state.run)) throw new ApiError("stage-out-of-order");
}

function requireWorkingCart(state: DemoState, command: { productionDate: string; cartNumber: number }): Cart {
  requireWorkingNight(state, command.productionDate);
  return requireCart(state, command.cartNumber);
}

export function requireCart(state: DemoState, cartNumber: number): Cart {
  const { products } = catalogOfNight(state.run, currentCatalog(state));
  const cart = ovenProgram(currentRun(state), products, state.plant).carts.find(({ number }) => number === cartNumber);
  if (!cart) throw new ApiError("unknown-item");
  return cart;
}

function isSameDough(one: Pick<DoughRecord, "productId" | "number">, other: Pick<DoughRecord, "productId" | "number">) {
  return one.productId === other.productId && one.number === other.number;
}

function recordOf({ floor }: DemoState, cartNumber: number): CartRecord {
  return floor.carts.find((record) => record.cartNumber === cartNumber) ?? { cartNumber, readings: [] };
}

function withCart(state: DemoState, record: CartRecord): DemoState {
  const others = state.floor.carts.filter(({ cartNumber }) => cartNumber !== record.cartNumber);
  return { ...state, floor: { ...state.floor, carts: [...others, record] } };
}
