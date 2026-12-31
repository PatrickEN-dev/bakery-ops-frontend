import { minutesAfterMidnightOf } from "./calendar";
import { CART_STEPS, type CartRecord, type CartStep, type NightFloor } from "./night-floor";
import { floorWith, NIGHT } from "./test-plant";

export const NEXT_DAY = "2026-08-13";
const NOON = "12:00";
const GOOD_CELSIUS = { dough: 23, baked: 97, packed: 30 };

type RackHours = Partial<Record<CartStep, string>> & { leftCold?: string };

export function momentAt(clock: string): string {
  return `${clock < NOON ? NEXT_DAY : NIGHT}T${clock}:00-03:00`;
}

export function minuteAt(clock: string): number {
  return minutesAfterMidnightOf(NIGHT, new Date(momentAt(clock)));
}

export function rackWith(cartNumber: number, { leftCold, ...hours }: RackHours): CartRecord {
  const readings = CART_STEPS.flatMap((step) => {
    const clock = hours[step];
    return clock === undefined ? [] : [{ step, celsius: GOOD_CELSIUS[step], at: momentAt(clock) }];
  });
  return leftCold === undefined ? { cartNumber, readings } : { cartNumber, readings, leftColdAt: momentAt(leftCold) };
}

export function floorOf(carts: CartRecord[], change: Partial<NightFloor> = {}): NightFloor {
  return { ...floorWith({}), carts, ...change };
}

export function doughsAtNoon(racks: number, change: Record<number, RackHours> = {}): CartRecord[] {
  return Array.from({ length: racks }, (_, index) => rackWith(index + 1, { dough: NOON, ...change[index + 1] }));
}
