"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  catalogQuery,
  historyQuery,
  nightFloorQuery,
  pastNightsQuery,
  plantQuery,
  productionRunQuery,
  specialOrdersQuery,
  workDaysQuery,
} from "@/api/queries";
import { countsOfNight, keptCounts } from "@/components/kept-counts";
import { useKeptValue } from "@/components/kept-value";
import { useLocalization } from "@/i18n/localization-provider";
import { NotesOfNight } from "./notes-of-night";

const NIGHT_PARAMETER = "night";

export function DeliveryNotesScreen() {
  const { language } = useLocalization();
  const requestedNight = useSearchParams().get(NIGHT_PARAMETER);
  const [
    { data: catalog },
    { data: run },
    { data: plant },
    { data: floor },
    { data: pastNights },
    { data: specialOrders },
    { data: history },
    { data: workDays },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      productionRunQuery,
      plantQuery,
      nightFloorQuery,
      pastNightsQuery,
      specialOrdersQuery,
      historyQuery,
      workDaysQuery,
    ],
  });
  const { dispatched } = countsOfNight(useKeptValue(keptCounts), run.productionDate);
  const pastNight = pastNights.find((night) => night.run.productionDate === requestedNight);

  return pastNight ? (
    <NotesOfNight
      {...pastNight}
      history={history}
      workDays={workDays}
      catalog={catalog}
      backHref={`/${language}/production/past-nights?item=${pastNight.run.productionDate}`}
    />
  ) : (
    <NotesOfNight
      run={run}
      plant={plant}
      floor={floor}
      specialOrders={specialOrders}
      history={history}
      workDays={workDays}
      catalog={catalog}
      countedToShip={dispatched}
      backHref={`/${language}/production`}
    />
  );
}
