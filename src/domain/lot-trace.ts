import type { IsoDate } from "./calendar";
import { usesIngredient, type Product } from "./catalog";
import type { CustomerQuantity, ProductionRun } from "./production-run";
import type { Lot } from "./stock";

export type DispatchedNight = {
  productionDate: IsoDate;
  dispatched: CustomerQuantity[];
  specialOrders: { id: string; customerName: string }[];
};

type TracedNight = {
  productionDate: IsoDate;
  grams: number;
  isDelivered: boolean;
  productIds: string[];
  customers: { id: string; name?: string }[];
};

type Receiver = { id: string; name?: string; productionDates: IsoDate[] };

type TraceSources = { run: ProductionRun; nights: readonly DispatchedNight[]; products: readonly Product[] };

export function traceLot({ ingredientId, uses }: Lot, { run, nights, products }: TraceSources): TracedNight[] {
  const madeWithIt = products.filter((product) => usesIngredient(product, ingredientId)).map(({ id }) => id);
  return uses
    .map(({ productionDate, grams }) => {
      const night = nights.find((one) => one.productionDate === productionDate);
      const lines = night?.dispatched ?? (productionDate === run.productionDate ? run.orders : []);
      const received = lines.filter(({ productId, units }) => units > 0 && madeWithIt.includes(productId));
      const customerIds = [...new Set(received.map(({ customerId }) => customerId))];
      return {
        productionDate,
        grams,
        isDelivered: night !== undefined,
        productIds: madeWithIt.filter((id) => received.some(({ productId }) => productId === id)),
        customers: customerIds.map((id) => ({
          id,
          name: night?.specialOrders.find((order) => order.id === id)?.customerName,
        })),
      };
    })
    .toReversed();
}

export function receiversOf(nights: readonly TracedNight[]): Receiver[] {
  const receivers = new Map<string, Receiver>();
  for (const { productionDate, customers } of nights) {
    for (const { id, name } of customers) {
      const { productionDates = [] } = receivers.get(id) ?? {};
      receivers.set(id, { id, name, productionDates: [...productionDates, productionDate] });
    }
  }
  return [...receivers.values()].toSorted((a, b) => b.productionDates.length - a.productionDates.length);
}
