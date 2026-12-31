import type { IsoDate } from "@/domain/calendar";
import { plannedDeliveryDates } from "@/domain/planning";
import { nightOf } from "@/domain/special-order";
import { buildRunOrders } from "./demand";
import { currentCatalog, withEveryOrder, type DemoState } from "./demo-state";
import { emptyFloor } from "./floor";
import { closedNights } from "./past-nights";

export function openNextNight(state: DemoState, productionDate: IsoDate): DemoState {
  const catalog = currentCatalog(state);
  const plannedDates = plannedDeliveryDates(productionDate);
  return {
    ...state,
    pastNights: closedNights(state),
    run: withEveryOrder({ productionDate, stage: "open", orders: buildRunOrders(productionDate, catalog) }, catalog),
    planAdjustments: state.planAdjustments.filter(({ deliveryDate }) => plannedDates.includes(deliveryDate)),
    specialOrders: state.specialOrders.filter((order) => nightOf(order) >= productionDate),
    floor: emptyFloor(productionDate),
    stepMovementIds: {},
  };
}
