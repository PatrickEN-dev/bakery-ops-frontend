import type { IsoDate } from "./calendar";
import type { Product } from "./catalog";
import { isBlocked, isLostWhole, type BreadLoss } from "./night-floor";
import { lotOf, ovenProgram } from "./oven-program";
import type { PastNight } from "./past-night";
import type { ProductionRun } from "./production-run";

type NightOnRecord = Pick<PastNight, "floor" | "plant"> & {
  run: Pick<ProductionRun, "productionDate" | "deliveryDates" | "orders">;
};

export type BlockedBread = { productionDate: IsoDate; loss: BreadLoss; lot: string; otherCartNumbers: number[] };

export function nightsOnRecord(tonight: NightOnRecord, nights: readonly PastNight[]): NightOnRecord[] {
  return [tonight, ...nights.filter(({ run }) => run.productionDate !== tonight.run.productionDate)];
}

export function blockedBread(nights: readonly NightOnRecord[], products: readonly Product[]): BlockedBread[] {
  return nights.flatMap(({ run, floor, plant }) =>
    floor.losses.filter(isBlocked).map((loss) => ({
      productionDate: run.productionDate,
      loss,
      lot: lotOf(run.productionDate, loss.cartNumber ?? undefined),
      otherCartNumbers: ovenProgram(run, products, plant)
        .carts.filter((cart) => cart.productId === loss.productId && cart.number !== loss.cartNumber)
        .filter((cart) => !isLostWhole(floor.losses, cart))
        .map(({ number }) => number),
    })),
  );
}
