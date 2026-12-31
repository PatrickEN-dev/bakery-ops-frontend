import type { RecordLeftovers } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import { previousProductionDate, type IsoDate } from "@/domain/calendar";
import type { DataChange } from "@/domain/data-change";
import type { ReportedDelivery } from "@/domain/history";
import { deliveryTo, isSameAnswer, leftoverDates, type Leftovers } from "@/domain/leftovers";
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
      const defectiveUnits = items?.find(({ productId }) => productId === record.productId)?.defectiveUnits;
      return { ...sale, soldUnits: items && sale.dispatchedUnits - unitsOf(items, record.productId), defectiveUnits };
    }),
  }));
}

export function recordLeftovers(state: DemoState, command: RecordLeftovers, now: Date): DemoState {
  const { productionDate, deliveryDate, customerId, before, after } = command;
  requireCurrentRun(state, productionDate);
  const history = reportedHistory(state);
  const customer = deliveryTo(history, { deliveryDate, customerId });
  const canAnswer = leftoverDates(history, productionDate, now).includes(deliveryDate);
  if (!customer || !canAnswer) throw new ApiError("unknown-item");
  if (!isSameAnswer(customer.items, before)) throw new ApiError("stale-values");
  if (after) {
    requireEachOnce(
      after.map(({ productId }) => productId),
      customer.received.map(({ productId }) => productId),
    );
    for (const { productId, units, defectiveUnits = 0 } of after) {
      requireWholeNumber(units, MAX_UNITS);
      requireWholeNumber(defectiveUnits, units);
      if (units > unitsOf(customer.received, productId)) throw new ApiError("leftover-exceeds-delivery");
    }
  }
  return withAnswer(state, { deliveryDate, customerId, items: after });
}

export function recordSales(state: DemoState, changes: readonly DataChange[]): DemoState {
  const sales = changes.flatMap(({ target, to }) => (target.kind === "sales" ? [{ ...target, soldUnits: to }] : []));
  if (sales.length === 0) return state;
  const history = reportedHistory(state);
  const answers = Map.groupBy(sales, ({ deliveryDate, customerId }) => `${deliveryDate}/${customerId}`);
  return [...answers.values()].reduce((current, lines) => withAnswer(current, answerOf(lines, history)), state);
}

function answerOf(
  lines: readonly (Omit<Leftovers, "items"> & { productId: string; soldUnits: number | null })[],
  history: readonly ReportedDelivery[],
): Leftovers {
  const [first] = lines;
  const delivered = first && deliveryTo(history, first);
  if (!delivered) throw new ApiError("unknown-item");
  const { deliveryDate, customerId } = first;
  requireEachOnce(
    lines.map(({ productId }) => productId),
    delivered.received.map(({ productId }) => productId),
  );
  if (lines.every(({ soldUnits }) => soldUnits === null)) return { deliveryDate, customerId, items: null };
  if (delivered.items !== null) throw new ApiError("stale-values");
  const items = lines.map(({ productId, soldUnits }) => {
    if (soldUnits === null) throw new ApiError("invalid-number");
    const units = unitsOf(delivered.received, productId) - soldUnits;
    if (units < 0) throw new ApiError("leftover-exceeds-delivery");
    return { productId, units };
  });
  return { deliveryDate, customerId, items };
}

function withAnswer(state: DemoState, answer: Leftovers): DemoState {
  const isReplaced = isOf(answer);
  return { ...state, leftovers: [...state.leftovers.filter((stored) => !isReplaced(stored)), answer] };
}

function isOf({ deliveryDate, customerId }: Omit<Leftovers, "items">): (stored: Leftovers) => boolean {
  return (stored) => stored.deliveryDate === deliveryDate && stored.customerId === customerId;
}
