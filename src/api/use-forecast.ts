import { useSuspenseQueries } from "@tanstack/react-query";
import { planDeliveriesAfterRun } from "@/domain/planning";
import { useLocalization } from "@/i18n/localization-provider";
import {
  catalogQuery,
  historyQuery,
  planAdjustmentsQuery,
  plantQuery,
  productionRunQuery,
  specialOrdersQuery,
  stockQuery,
  workDaysQuery,
} from "./queries";

export function useForecast() {
  const { language } = useLocalization();
  const [
    { data: catalog },
    { data: run },
    { data: planAdjustments },
    { data: specialOrders },
    { data: stock },
    { data: history },
    { data: plant },
    { data: workDays },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      productionRunQuery,
      planAdjustmentsQuery,
      specialOrdersQuery,
      stockQuery,
      historyQuery,
      plantQuery,
      workDaysQuery,
    ],
  });
  const plannedDeliveries = planDeliveriesAfterRun({
    run,
    workDays,
    products: catalog.products,
    history,
    adjustments: planAdjustments,
    specialOrders,
  });
  return { catalog, run, workDays, planAdjustments, plannedDeliveries, specialOrders, stock, history, plant };
}
