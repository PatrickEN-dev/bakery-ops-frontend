import type { AcceptLateOrders, SaveClosingTime } from "@/api/bakery-api";
import { ApiError } from "@/api/api-error";
import type { OrderDeadline } from "@/domain/order-deadline";
import { MINUTES_PER_DAY, MINUTES_PER_HOUR } from "@/domain/plant";
import { requireCurrentRun, requireWholeNumber, type DemoState } from "./demo-state";

export const USUAL_DEADLINE: OrderDeadline = { closesAt: 13 * MINUTES_PER_HOUR, lateOrdersAcceptedOn: null };

export function saveClosingTime(state: DemoState, { before, after }: SaveClosingTime): DemoState {
  if (state.orderDeadline.closesAt !== before) throw new ApiError("stale-values");
  requireWholeNumber(after, MINUTES_PER_DAY - 1);
  return { ...state, orderDeadline: { ...state.orderDeadline, closesAt: after } };
}

export function acceptLateOrders(state: DemoState, { productionDate }: AcceptLateOrders): DemoState {
  requireCurrentRun(state, productionDate);
  if (state.run.stage !== "open") throw new ApiError("run-locked");
  return { ...state, orderDeadline: { ...state.orderDeadline, lateOrdersAcceptedOn: productionDate } };
}
