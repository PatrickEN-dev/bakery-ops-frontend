import { addDays, coveredDeliveries, previousProductionDate, type IsoDate } from "./calendar";
import { findById, type Product } from "./catalog";
import { unitsOf, type Order, type ProductionRun, type ProductQuantity } from "./production-run";

const MAX_DAYS_AHEAD = 60;

export type SpecialOrder = {
  id: string;
  customerName: string;
  deliveryDate: IsoDate;
  items: ProductQuantity[];
};

export type SpecialOrderProblem = "no-name" | "too-early" | "too-late" | "no-product";

type RunStage = Pick<ProductionRun, "productionDate" | "stage">;

export function nightOf({ deliveryDate }: Pick<SpecialOrder, "deliveryDate">): IsoDate {
  return previousProductionDate(deliveryDate);
}

export function isOpenToChanges(order: SpecialOrder, { productionDate, stage }: RunStage): boolean {
  return stage === "open" || nightOf(order) !== productionDate;
}

export function deliveryDatesToChoose({ productionDate, stage }: RunStage): { first: IsoDate; last: IsoDate } {
  const lastOfTheNight = coveredDeliveries(productionDate).at(-1) ?? productionDate;
  return {
    first: addDays(stage === "open" ? productionDate : lastOfTheNight, 1),
    last: addDays(productionDate, MAX_DAYS_AHEAD),
  };
}

export function problemsOf({ customerName, deliveryDate, items }: SpecialOrder, run: RunStage): SpecialOrderProblem[] {
  const { first, last } = deliveryDatesToChoose(run);
  const problems: SpecialOrderProblem[] = [];
  if (customerName.trim() === "") problems.push("no-name");
  if (deliveryDate < first) problems.push("too-early");
  if (deliveryDate > last) problems.push("too-late");
  if (items.every(({ units }) => units === 0)) problems.push("no-product");
  return problems;
}

export function isSameSpecialOrder(one: SpecialOrder | null, other: SpecialOrder | null): boolean {
  if (!one || !other) return one === other;
  return (
    one.id === other.id &&
    one.customerName === other.customerName &&
    one.deliveryDate === other.deliveryDate &&
    one.items.length === other.items.length &&
    one.items.every(({ productId, units }) => unitsOf(other.items, productId) === units)
  );
}

export function salesValueCents(items: readonly ProductQuantity[], products: readonly Product[]): number {
  return items.reduce((total, { productId, units }) => total + units * findById(products, productId).salePriceCents, 0);
}

export function isSpecial({ customerId }: Pick<Order, "customerId">, specialOrders: readonly SpecialOrder[]): boolean {
  return specialOrders.some(({ id }) => id === customerId);
}

export function withSpecialOrders(
  run: ProductionRun,
  specialOrders: readonly SpecialOrder[],
  products: readonly Product[],
): ProductionRun {
  const ofTheNight = specialOrders.filter((order) => nightOf(order) === run.productionDate);
  return {
    ...run,
    orders: [
      ...run.orders.filter((order) => !isSpecial(order, specialOrders)),
      ...ofTheNight.flatMap(({ id: customerId, items }) =>
        products.map(({ id: productId }) => {
          const units = unitsOf(items, productId);
          return { customerId, productId, units, originalUnits: units };
        }),
      ),
    ],
  };
}
