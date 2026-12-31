import { useSuspenseQueries } from "@tanstack/react-query";
import type { CurrentData } from "@/domain/data-change";
import { useLocalization } from "@/i18n/localization-provider";
import { catalogQuery, historyQuery, planAdjustmentsQuery, productionRunQuery, stockQuery } from "./queries";

export function useCurrentData(): CurrentData {
  const { language } = useLocalization();
  const [{ data: catalog }, { data: run }, { data: planAdjustments }, { data: stock }, { data: history }] =
    useSuspenseQueries({
      queries: [catalogQuery(language), productionRunQuery, planAdjustmentsQuery, stockQuery, historyQuery],
    });
  return { catalog, run, planAdjustments, balances: stock.balances, history };
}
