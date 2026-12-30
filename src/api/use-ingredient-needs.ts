import { useSuspenseQueries } from "@tanstack/react-query";
import { planDeliveriesAfterRun } from "@/domain/planning";
import { ingredientNeeds } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";
import { catalogQuery, historyQuery, planAdjustmentsQuery, productionRunQuery, stockQuery } from "./queries";

export function useIngredientNeeds() {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: adjustments }, { data: stock }, { data: history }] =
    useSuspenseQueries({
      queries: [catalogQuery(language), productionRunQuery, planAdjustmentsQuery, stockQuery, historyQuery],
    });
  const plannedDeliveries = planDeliveriesAfterRun({
    productionDate: run.productionDate,
    products: catalog.products,
    history,
    adjustments,
  });
  const forecast = { catalog, run, plannedDeliveries, stock };
  return { ...forecast, forecast, history, needs: ingredientNeeds(forecast) };
}
