import type { IsoDate } from "@/domain/calendar";
import { plannedDeliveryDates, planOfNight } from "@/domain/planning";
import { nightOf, withUsualOrdersReplaced } from "@/domain/special-order";
import { buildRunOrders } from "./demand";
import { currentCatalog, withEveryOrder, type DemoState } from "./demo-state";
import { emptyFloor } from "./floor";
import { reportedHistory } from "./leftovers";
import { closedNights } from "./past-nights";

export function openNextNight(state: DemoState, productionDate: IsoDate): DemoState {
  const catalog = currentCatalog(state);
  const plannedDates = plannedDeliveryDates(productionDate);
  const specialOrders = state.specialOrders.filter((order) => nightOf(order) >= productionDate);
  const run = withEveryOrder(
    { productionDate, stage: "open", orders: buildRunOrders(productionDate, catalog) },
    catalog,
  );
  const opened: DemoState = {
    ...state,
    pastNights: closedNights(state),
    run: withUsualOrdersReplaced(run, specialOrders),
    planAdjustments: state.planAdjustments.filter(({ deliveryDate }) => plannedDates.includes(deliveryDate)),
    specialOrders,
    floor: emptyFloor(productionDate),
    stepMovementIds: {},
    planNotes: state.planNotes.filter(({ night }) => night > productionDate),
  };
  return {
    ...opened,
    openingPlan: planOfNight({
      productionDate,
      products: catalog.products,
      history: reportedHistory(opened),
      adjustments: state.planAdjustments,
      specialOrders,
    }),
  };
}
