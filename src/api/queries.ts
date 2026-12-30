import { queryOptions } from "@tanstack/react-query";
import type { Language } from "@/i18n/languages";
import { bakeryApi } from "./client";

export const catalogQuery = (language: Language) =>
  queryOptions({ queryKey: ["catalog", language], queryFn: () => bakeryApi.getCatalog(language) });

export const productionRunQuery = queryOptions({
  queryKey: ["production-run"],
  queryFn: () => bakeryApi.getProductionRun(),
});

export const planAdjustmentsQuery = queryOptions({
  queryKey: ["plan-adjustments"],
  queryFn: () => bakeryApi.getPlanAdjustments(),
});

export const stockQuery = queryOptions({ queryKey: ["stock"], queryFn: () => bakeryApi.getStock() });

export const historyQuery = queryOptions({ queryKey: ["history"], queryFn: () => bakeryApi.getHistory() });
