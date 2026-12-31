import { useSuspenseQueries } from "@tanstack/react-query";
import {
  catalogQuery,
  historyQuery,
  pastLossesQuery,
  pastNightsQuery,
  planAdjustmentsQuery,
  productionRunQuery,
  specialOrdersQuery,
  stockQuery,
  workDaysQuery,
  storeroomLossesQuery,
} from "@/api/queries";
import { useNow } from "@/components/use-now";
import type { Catalog, Ingredient } from "@/domain/catalog";
import type { CurrentData } from "@/domain/data-change";
import { lastDeliveryDay } from "@/domain/history";
import { planDeliveriesAfterRun } from "@/domain/planning";
import type { ExportData } from "@/domain/spreadsheet/export-sheets";
import type { ImportSource } from "@/domain/spreadsheet/import-context";
import { describePacks } from "@/i18n/describe-packs";
import { useLocalization } from "@/i18n/localization-provider";
import { spreadsheetWords } from "@/i18n/spreadsheet-words";

type SpreadsheetData = { catalog: Catalog; current: CurrentData; exportData: ExportData; importSource: ImportSource };

export function useSpreadsheetData(): SpreadsheetData {
  const localization = useLocalization();
  const now = useNow();
  const [
    english,
    portuguese,
    { data: run },
    { data: planAdjustments },
    { data: specialOrders },
    { data: stock },
    { data: history },
    { data: pastLosses },
    { data: pastNights },
    { data: workDays },
    { data: storeroomLosses },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery("en"),
      catalogQuery("pt-BR"),
      productionRunQuery,
      planAdjustmentsQuery,
      specialOrdersQuery,
      stockQuery,
      historyQuery,
      pastLossesQuery,
      pastNightsQuery,
      workDaysQuery,
      storeroomLossesQuery,
    ],
  });
  const catalog = localization.language === "en" ? english.data : portuguese.data;
  const plannedDeliveries = planDeliveriesAfterRun({
    run,
    workDays,
    products: catalog.products,
    history,
    adjustments: planAdjustments,
    specialOrders,
  });
  const current = { run, planAdjustments, balances: stock.balances, history, catalog };
  return {
    catalog,
    current,
    exportData: {
      catalog,
      run,
      plannedDeliveries,
      specialOrders,
      stock,
      history,
      pastLosses,
      pastNights,
      storeroomLosses,
      describePack: (ingredient: Ingredient) => describePacks(localization, ingredient, 1),
      dateOf: localization.format.bakeryDate,
      timeOf: localization.format.timeOf,
    },
    importSource: {
      catalogs: [english.data, portuguese.data],
      words: spreadsheetWords,
      current,
      workDays,
      plannedDeliveries,
      deliveredUntil: lastDeliveryDay(run.productionDate, now),
    },
  };
}
