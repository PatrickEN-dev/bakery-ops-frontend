import type { RecordLeftovers } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { previousProductionDate, type IsoDate } from "@/domain/calendar";
import type { ReportedDelivery } from "@/domain/history";
import { isSameAnswer, leftoverDates, leftoversByCustomer, type Leftovers } from "@/domain/leftovers";
import { MAX_UNITS, unitsOf } from "@/domain/production-run";
import { buildCatalog } from "./catalog-data";
import { buildHistory } from "./demand";
import { requireCurrentRun, requireEachOnce, requireWholeNumber, type DemoState } from "./demo-state";

const STILL_TO_ANSWER = ["trilho", "relogio"];

export function leftoversStillMissing(productionDate: IsoDate): Leftovers[] {
  const deliveryDate = previousProductionDate(productionDate);
  return STILL_TO_ANSWER.map((customerId) => ({ deliveryDate, customerId, items: null }));
}

export function reportedHistory({
  startedOn,
  run,
  closedDeliveries,
  leftovers,
}: Pick<DemoState, "startedOn" | "run" | "closedDeliveries" | "leftovers">): ReportedDelivery[] {
  const closedDates = new Set(closedDeliveries.map(({ deliveryDate }) => deliveryDate));
  const fictional = buildHistory(run.productionDate, startedOn, buildCatalog("en"));
  const history = [...fictional.filter(({ deliveryDate }) => !closedDates.has(deliveryDate)), ...closedDeliveries];
  const byDate = history.toSorted((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  return byDate.map((record) => ({
    ...record,
    sales: record.sales.map((sale) => {
      const reported = leftovers.find(isOf({ deliveryDate: record.deliveryDate, customerId: sale.customerId }));
      if (!reported) return sale;
      const { items } = reported;
      return { ...sale, soldUnits: items && sale.dispatchedUnits - unitsOf(items, record.productId) };
    }),
  }));
}

export function recordLeftovers(state: DemoState, command: RecordLeftovers): DemoState {
  const { productionDate, deliveryDate, customerId, before, after } = command;
  requireCurrentRun(state, productionDate);
  const history = reportedHistory(state);
  const customer = leftoversByCustomer(history, deliveryDate).find((delivered) => delivered.customerId === customerId);
  if (!customer || !leftoverDates(history, productionDate).includes(deliveryDate)) throw new ApiError("unknown-item");
  if (!isSameAnswer(customer.items, before)) throw new ApiError("stale-values");
  if (after) {
    requireEachOnce(
      after.map(({ productId }) => productId),
      customer.received.map(({ productId }) => productId),
    );
    for (const { productId, units } of after) {
      requireWholeNumber(units, MAX_UNITS);
      if (units > unitsOf(customer.received, productId)) throw new ApiError("leftover-exceeds-delivery");
    }
  }
  const isReplaced = isOf({ deliveryDate, customerId });
  return {
    ...state,
    leftovers: [...state.leftovers.filter((stored) => !isReplaced(stored)), { deliveryDate, customerId, items: after }],
  };
}

function isOf({ deliveryDate, customerId }: Omit<Leftovers, "items">): (stored: Leftovers) => boolean {
  return (stored) => stored.deliveryDate === deliveryDate && stored.customerId === customerId;
}
