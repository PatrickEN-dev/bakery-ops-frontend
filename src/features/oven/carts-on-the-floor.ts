import { cartStatus, stoppedMinutes, type CartStatus, type NightFloor, type Reading } from "@/domain/night-floor";
import type { Cart } from "@/domain/oven-program";
import type { ProductionRun } from "@/domain/production-run";

export type CartOnTheFloor = { cart: Cart; status: CartStatus; readings: Reading[] };

export function isNightWorking({ stage }: Pick<ProductionRun, "stage">): boolean {
  return stage === "picked" || stage === "produced";
}

export function cartsOnTheFloor(carts: readonly Cart[], floor: NightFloor): CartOnTheFloor[] {
  const delay = stoppedMinutes(floor);
  return carts.map((cart) => {
    const record = floor.carts.find(({ cartNumber }) => cartNumber === cart.number);
    const status = cartStatus(record, cart.baking);
    const wasBaked = status.done.some(({ step }) => step === "baked");
    return {
      cart: wasBaked ? cart : delayed(cart, delay),
      status,
      readings: record?.readings ?? [],
    };
  });
}

function delayed(cart: Cart, minutes: number): Cart {
  return {
    ...cart,
    outOfTheColdAt: cart.outOfTheColdAt + minutes,
    inAt: cart.inAt + minutes,
    outAt: cart.outAt + minutes,
  };
}
