import { MILLISECONDS_PER_MINUTE, minutesAfterMidnightOf, type IsoDate } from "./calendar";
import type { ProductionRun, ProductQuantity } from "./production-run";

export const LOSS_CAUSES = ["overproofed", "burned", "crushed", "dough", "suspect", "other"] as const;
export const LOSS_DESTINATIONS = ["discard", "crumbs", "loose", "donation", "held"] as const;
export const STOP_AREAS = ["oven", "dough", "packing"] as const;
export const STOP_CAUSES = [
  "no-dough",
  "no-rack",
  "no-ingredient",
  "no-bread",
  "no-material",
  "equipment",
  "power",
  "other",
] as const;
export const CART_STEPS = ["dough", "baked", "packed"] as const;
export const HELD_OUTCOMES = ["released", "discarded"] as const;
export const CLEANING_AREAS = ["dough", "oven", "packing"] as const;
export const ROOMS = ["cold-room", "proofing"] as const;

export type LossCause = (typeof LOSS_CAUSES)[number];
export type LossDestination = (typeof LOSS_DESTINATIONS)[number];
export type StopArea = (typeof STOP_AREAS)[number];
export type StopCause = (typeof STOP_CAUSES)[number];
export type CartStep = (typeof CART_STEPS)[number];
export type HeldOutcome = (typeof HELD_OUTCOMES)[number];
export type CleaningArea = (typeof CLEANING_AREAS)[number];
export type Room = (typeof ROOMS)[number];

export type Reading = { step: CartStep; celsius: number; at: string };
export type CartRecord = { cartNumber: number; readings: Reading[]; leftColdAt?: string };
export type DoughRecord = {
  productId: string;
  number: number;
  celsius: number;
  pieceGrams: number | null;
  by: string;
  at: string;
};
export type BreadLoss = ProductQuantity & {
  id: string;
  cause: LossCause;
  destination: LossDestination;
  cartNumber: number | null;
  decision?: { outcome: HeldOutcome; at: string };
};
export type RoomReading = { room: Room; celsius: number; at: string };
export type Departure = { routeId: string; deliveryDate: IsoDate; driver: string; at: string };
export type Signature = { step: "picking" | "production" | "dispatch"; by: string };
export type Cleaning = { area: CleaningArea; at: string };
export type NightStop = {
  id: string;
  area: StopArea;
  oven: number | null;
  cause: StopCause;
  startedAt: string;
  minutes: number | null;
};
export type LateOrder = { customerId: string; productId: string; before: number; after: number; at: string };
export type NightFloor = {
  productionDate: IsoDate;
  doughs: DoughRecord[];
  carts: CartRecord[];
  losses: BreadLoss[];
  stops: NightStop[];
  rooms: RoomReading[];
  departures: Departure[];
  signatures: Signature[];
  cleaning: Cleaning[];
  lateOrders: LateOrder[];
};
export type PastLoss = ProductQuantity & {
  deliveryDate: IsoDate;
  cause: LossCause | "left-over";
  destination: LossDestination;
  lossCents: number;
};

const ACCEPTED_CELSIUS: Record<CartStep, { from: number; to: number }> = {
  dough: { from: 22, to: 24 },
  baked: { from: 96, to: 100 },
  packed: { from: 0, to: 35 },
};
const ROOM_CELSIUS: Record<Room, { from: number; to: number }> = {
  "cold-room": { from: 3, to: 5 },
  proofing: { from: 26, to: 28 },
};
export const MAX_CELSIUS = 120;
export const MAX_STOP_MINUTES = 600;
export const MAX_PERSON_NAME_LENGTH = 40;
export const USUAL_DESTINATION: Record<LossCause, LossDestination> = {
  overproofed: "discard",
  burned: "discard",
  crushed: "loose",
  dough: "discard",
  suspect: "held",
  other: "discard",
};
export const LEFT_OVER_DESTINATIONS = [
  "crumbs",
  "donation",
  "loose",
  "discard",
] as const satisfies readonly LossDestination[];
export const USUAL_LEFT_OVER_DESTINATION: LossDestination = "crumbs";
const CAUSES_OF_AREA: Record<StopArea, readonly StopCause[]> = {
  oven: ["no-dough", "no-rack", "equipment", "power", "other"],
  dough: ["no-ingredient", "equipment", "power", "other"],
  packing: ["no-bread", "no-material", "equipment", "power", "other"],
};
const LIMITED_DESTINATIONS: Partial<Record<LossCause, readonly LossDestination[]>> = {
  suspect: ["discard", "held"],
  dough: ["discard", "crumbs", "held"],
  overproofed: ["discard", "crumbs", "held"],
};

type TimeSpan = { from: number; to: number };

export type StopSpan = TimeSpan & { oven: number | null };
export type CartStatus = { next: CartStep | null; heldAt: Reading | null; done: Reading[] };
export type HeldCart = { cartNumber: number; reading: Reading };

export function destinationsFor(cause: LossCause): readonly LossDestination[] {
  return LIMITED_DESTINATIONS[cause] ?? LOSS_DESTINATIONS;
}

export function isBlocked({ destination, decision }: Pick<BreadLoss, "destination" | "decision">): boolean {
  return destination === "held" && decision === undefined;
}

export function isAccepted({ step, celsius }: Pick<Reading, "step" | "celsius">): boolean {
  return isWithin(ACCEPTED_CELSIUS[step], celsius);
}

export function isRoomRight({ room, celsius }: Pick<RoomReading, "room" | "celsius">): boolean {
  return isWithin(ROOM_CELSIUS[room], celsius);
}

export function lastReadingOf({ rooms }: Pick<NightFloor, "rooms">, room: Room): RoomReading | null {
  return rooms.findLast((reading) => reading.room === room) ?? null;
}

export function badRooms(floor: Pick<NightFloor, "rooms">): RoomReading[] {
  return ROOMS.flatMap((room) => {
    const last = lastReadingOf(floor, room);
    return last && !isRoomRight(last) ? [last] : [];
  });
}

export function causesOfStop(area: StopArea): readonly StopCause[] {
  return CAUSES_OF_AREA[area];
}

export function isAbovePossible({ step, celsius }: Pick<Reading, "step" | "celsius">): boolean {
  return step === "baked" && celsius > ACCEPTED_CELSIUS.baked.to;
}

export function cartSteps({ restsInTheCold }: { restsInTheCold: boolean }): CartStep[] {
  return restsInTheCold ? [...CART_STEPS] : ["baked", "packed"];
}

export function cartStatus(record: CartRecord | undefined, baking: { restsInTheCold: boolean }): CartStatus {
  const readings = record?.readings ?? [];
  const done = readings.filter(isAccepted);
  const next = cartSteps(baking).find((step) => !done.some((reading) => reading.step === step)) ?? null;
  const last = readings.at(-1);
  return { next, done, heldAt: last && !isAccepted(last) ? last : null };
}

export function lostUnitsOf(losses: readonly BreadLoss[], productId: string): number {
  return losses.reduce((total, loss) => (loss.productId === productId ? total + loss.units : total), 0);
}

export function lostUnitsOfCart(losses: readonly BreadLoss[], cartNumber: number): number {
  return losses.reduce((total, loss) => (loss.cartNumber === cartNumber ? total + loss.units : total), 0);
}

export function isLostWhole(
  losses: readonly BreadLoss[],
  { number, units }: { number: number; units: number },
): boolean {
  return lostUnitsOfCart(losses, number) >= units;
}

export function heldCarts(
  carts: readonly { number: number; units: number; baking: { restsInTheCold: boolean } }[],
  floor: Pick<NightFloor, "carts" | "losses">,
): HeldCart[] {
  return carts.flatMap((cart) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === cart.number);
    const { heldAt } = cartStatus(record, cart.baking);
    return heldAt && !isLostWhole(floor.losses, cart) ? [{ cartNumber: cart.number, reading: heldAt }] : [];
  });
}

export function isNightWorking({ stage }: Pick<ProductionRun, "stage">): boolean {
  return stage === "picked" || stage === "produced";
}

export function openStops({ stops }: Pick<NightFloor, "stops">): NightStop[] {
  return stops.filter(({ minutes }) => minutes === null);
}

export function isSamePlace(one: Pick<NightStop, "area" | "oven">, other: Pick<NightStop, "area" | "oven">): boolean {
  if (one.area !== other.area) return false;
  return one.oven === null || other.oven === null || one.oven === other.oven;
}

export function ovenStoppedMinutes({ stops }: Pick<NightFloor, "stops">): number {
  const spans = stops
    .filter(({ area }) => area === "oven")
    .map(({ startedAt, minutes }) => {
      const from = Date.parse(startedAt) / MILLISECONDS_PER_MINUTE;
      return { from, to: from + (minutes ?? 0) };
    });
  return Math.round(joinedSpans(spans).reduce((total, { from, to }) => total + to - from, 0));
}

export function ovenStopSpans(
  { productionDate, stops }: Pick<NightFloor, "productionDate" | "stops">,
  now = 0,
): StopSpan[] {
  return stops
    .filter(({ area }) => area === "oven")
    .map(({ oven, startedAt, minutes }) => {
      const from = minutesAfterMidnightOf(productionDate, new Date(startedAt));
      return { oven, from, to: minutes === null ? Math.max(from, now) : from + minutes };
    });
}

export function spansOfOven(stops: readonly StopSpan[], oven: number): TimeSpan[] {
  return joinedSpans(stops.filter((stop) => stop.oven === null || stop.oven === oven));
}

function joinedSpans(spans: readonly TimeSpan[]): TimeSpan[] {
  return spans
    .toSorted((a, b) => a.from - b.from)
    .reduce<TimeSpan[]>((joined, { from, to }) => {
      const last = joined.at(-1);
      if (!last || from > last.to) return [...joined, { from, to }];
      return [...joined.slice(0, -1), { from: last.from, to: Math.max(last.to, to) }];
    }, []);
}

export function hasWorkRecorded({ doughs, carts, losses, departures }: NightFloor): boolean {
  const isWritten = ({ readings, leftColdAt }: CartRecord) => readings.length > 0 || leftColdAt !== undefined;
  return doughs.length > 0 || losses.length > 0 || departures.length > 0 || carts.some(isWritten);
}

export function lossesByCause(
  losses: readonly PastLoss[],
): { cause: PastLoss["cause"]; units: number; lossCents: number }[] {
  const causes = [...new Set(losses.map(({ cause }) => cause))];
  return causes
    .map((cause) => {
      const own = losses.filter((loss) => loss.cause === cause);
      return {
        cause,
        units: own.reduce((total, { units }) => total + units, 0),
        lossCents: Math.round(own.reduce((total, { lossCents }) => total + lossCents, 0)),
      };
    })
    .toSorted((a, b) => b.lossCents - a.lossCents);
}

function isWithin({ from, to }: { from: number; to: number }, celsius: number): boolean {
  return celsius >= from && celsius <= to;
}
