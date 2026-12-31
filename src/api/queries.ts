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

export const specialOrdersQuery = queryOptions({
  queryKey: ["special-orders"],
  queryFn: () => bakeryApi.getSpecialOrders(),
});

export const stockQuery = queryOptions({ queryKey: ["stock"], queryFn: () => bakeryApi.getStock() });

export const historyQuery = queryOptions({ queryKey: ["history"], queryFn: () => bakeryApi.getHistory() });

export const plantQuery = queryOptions({ queryKey: ["plant"], queryFn: () => bakeryApi.getPlant() });

export const nightFloorQuery = queryOptions({ queryKey: ["night-floor"], queryFn: () => bakeryApi.getNightFloor() });

export const pastNightsQuery = queryOptions({
  queryKey: ["past-nights"],
  queryFn: () => bakeryApi.getPastNights(),
});

export const storeroomLossesQuery = queryOptions({
  queryKey: ["storeroom-losses"],
  queryFn: () => bakeryApi.getStoreroomLosses(),
});

export const pastLossesQuery = queryOptions({ queryKey: ["past-losses"], queryFn: () => bakeryApi.getPastLosses() });

export const orderDeadlineQuery = queryOptions({
  queryKey: ["order-deadline"],
  queryFn: () => bakeryApi.getOrderDeadline(),
});

export const openingPlanQuery = queryOptions({
  queryKey: ["opening-plan"],
  queryFn: () => bakeryApi.getOpeningPlan(),
});

export const planNotesQuery = queryOptions({ queryKey: ["plan-notes"], queryFn: () => bakeryApi.getPlanNotes() });

export const upkeepQuery = queryOptions({ queryKey: ["upkeep"], queryFn: () => bakeryApi.getUpkeep() });

export const workDaysQuery = queryOptions({ queryKey: ["work-days"], queryFn: () => bakeryApi.getWorkDays() });
