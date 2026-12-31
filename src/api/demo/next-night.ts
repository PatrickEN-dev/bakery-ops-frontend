import { coveredDeliveries, firstProductionDateFrom, type IsoDate } from "@/domain/calendar";
import { planOfNight } from "@/domain/planning";
import { nextNightAfter } from "@/domain/production-run";
import { withUsualOrdersReplaced } from "@/domain/special-order";
import { buildRunOrders } from "./demand";
import { currentCatalog, withEveryOrder, type DemoState } from "./demo-state";
import { emptyFloor } from "./floor";
import { reportedHistory } from "./leftovers";
import { closedNights } from "./past-nights";

export function openNextNight(state: DemoState, today: IsoDate): DemoState {
  const { workDays } = state;
  const nextNight = nextNightAfter(state.run);
  const productionDate = firstProductionDateFrom(today > nextNight ? today : nextNight, workDays);
  const deliveryDates = coveredDeliveries(productionDate, workDays);
  const catalog = currentCatalog(state);
  const specialOrders = state.specialOrders.filter(({ deliveryDate }) => deliveryDate > productionDate);
  const run = withEveryOrder(
    { productionDate, deliveryDates, stage: "open", orders: buildRunOrders(deliveryDates, catalog) },
    catalog,
  );
  const opened: DemoState = {
    ...state,
    pastNights: closedNights(state),
    run: withUsualOrdersReplaced(run, specialOrders),
    planAdjustments: state.planAdjustments.filter(({ deliveryDate }) => deliveryDate > nextNightAfter(run)),
    specialOrders,
    floor: emptyFloor(productionDate),
    stepMovementIds: {},
    planNotes: state.planNotes.filter(({ night }) => night > productionDate),
  };
  return {
    ...opened,
    openingPlan: planOfNight({
      run,
      workDays,
      products: catalog.products,
      history: reportedHistory(opened),
      adjustments: state.planAdjustments,
      specialOrders,
    }),
  };
}
