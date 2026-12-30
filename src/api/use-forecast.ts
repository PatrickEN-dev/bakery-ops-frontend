import { useSuspenseQueries } from "@tanstack/react-query";
import { planDeliveriesAfterRun } from "@/domain/planning";
import { useLocalization } from "@/i18n/localization-provider";
import {
  catalogQuery,
  historyQuery,
  planAdjustmentsQuery,
  productionRunQuery,
  specialOrdersQuery,
  stockQuery,
} from "./queries";

export function useForecast() {
  const { language } = useLocalization();
  const [
    { data: catalog },
    { data: run },
    { data: adjustments },
    { data: specialOrders },
    { data: stock },
    { data: history },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      productionRunQuery,
      planAdjustmentsQuery,
      specialOrdersQuery,
      stockQuery,
      historyQuery,
    ],
  });
  const plannedDeliveries = planDeliveriesAfterRun({
    productionDate: run.productionDate,
    products: catalog.products,
    history,
    adjustments,
  });
  return { catalog, run, plannedDeliveries, specialOrders, stock, history };
}
