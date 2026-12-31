import { minutesAfterMidnightOf, type IsoDate } from "./calendar";
import type { ProductionRun, ProductQuantity } from "./production-run";

export const LOSS_CAUSES = ["overproofed", "burned", "crushed", "dough", "suspect", "other"] as const;
export const LOSS_DESTINATIONS = ["discard", "crumbs", "loose", "donation", "held"] as const;
export const STOP_CAUSES = ["no-dough", "no-rack", "oven", "power", "other"] as const;
export const CART_STEPS = ["dough", "baked", "packed"] as const;
export const HELD_OUTCOMES = ["released", "discarded"] as const;
export const CLEANING_AREAS = ["dough", "oven", "packing", "cold-room"] as const;

export type LossCause = (typeof LOSS_CAUSES)[number];
export type LossDestination = (typeof LOSS_DESTINATIONS)[number];
export type StopCause = (typeof STOP_CAUSES)[number];
export type CartStep = (typeof CART_STEPS)[number];
export type HeldOutcome = (typeof HELD_OUTCOMES)[number];
export type CleaningArea = (typeof CLEANING_AREAS)[number];

export type Reading = { step: CartStep; celsius: number; at: string };
export type CartRecord = { cartNumber: number; readings: Reading[] };
export type BreadLoss = ProductQuantity & {
  id: string;
  cause: LossCause;
  destination: LossDestination;
  cartNumber: number | null;
  decision?: { outcome: HeldOutcome; at: string };
};
export type ColdRoomReading = { celsius: number; at: string };
export type Departure = { routeId: string; deliveryDate: IsoDate; driver: string; at: string };
export type Signature = { step: "picking" | "production" | "dispatch"; by: string };
export type Cleaning = { area: CleaningArea; at: string };
export type OvenStop = { id: string; cause: StopCause; startedAt: string; minutes: number | null };
export type NightFloor = {
  productionDate: IsoDate;
  carts: CartRecord[];
  losses: BreadLoss[];
  stops: OvenStop[];
  coldRoom: ColdRoomReading[];
  departures: Departure[];
  signatures: Signature[];
  cleaning: Cleaning[];
};
export type PastLoss = ProductQuantity & { deliveryDate: IsoDate; cause: LossCause | "left-over"; lossCents: number };

const ACCEPTED_CELSIUS: Record<CartStep, { from: number; to: number }> = {
  dough: { from: 22, to: 24 },
  baked: { from: 96, to: 100 },
  packed: { from: 0, to: 35 },
};
const COLD_ROOM_CELSIUS = { from: 3, to: 5 };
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
const LIMITED_DESTINATIONS: Partial<Record<LossCause, readonly LossDestination[]>> = {
  suspect: ["discard", "held"],
  dough: ["discard", "crumbs", "held"],
  overproofed: ["discard", "crumbs", "held"],
};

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

export function isColdEnough(celsius: number): boolean {
  return isWithin(COLD_ROOM_CELSIUS, celsius);
}

export function badColdRoom({ coldRoom }: Pick<NightFloor, "coldRoom">): ColdRoomReading | null {
  const last = coldRoom.at(-1);
  return last && !isColdEnough(last.celsius) ? last : null;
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

export function openStop({ stops }: Pick<NightFloor, "stops">): OvenStop | null {
  return stops.find(({ minutes }) => minutes === null) ?? null;
}

export function stoppedMinutes({ stops }: Pick<NightFloor, "stops">): number {
  return stops.reduce((total, { minutes }) => total + (minutes ?? 0), 0);
}

export function stoppedMinutesAfter(
  startsAt: number,
  { productionDate, stops }: Pick<NightFloor, "productionDate" | "stops">,
): number {
  return stops.reduce((total, { startedAt, minutes }) => {
    const stoppedAt = minutesAfterMidnightOf(productionDate, new Date(startedAt));
    const minutesBefore = Math.max(0, startsAt - stoppedAt);
    return total + Math.max(0, (minutes ?? 0) - minutesBefore);
  }, 0);
}

export function hasWorkRecorded({ carts, losses, departures }: NightFloor): boolean {
  return losses.length > 0 || departures.length > 0 || carts.some(({ readings }) => readings.length > 0);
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
