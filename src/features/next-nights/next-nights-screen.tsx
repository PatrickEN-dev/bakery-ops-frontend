"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import { nightFloorQuery, plantQuery } from "@/api/queries";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { WorkArea } from "@/components/work-area";
import { nightsBeyondTheOven } from "@/domain/attention";
import { bakeNights, datesWithoutProduction, heaviestNight } from "@/domain/bake-nights";
import { useLocalization } from "@/i18n/localization-provider";
import { NightChart } from "./night-chart";
import { NightEditor } from "./night-editor";

export function NextNightsScreen() {
  const { messages, format } = useLocalization();
  const text = messages.nextNights;
  const { item } = usePanel();
  const forecast = useForecast();
  const [{ data: plant }, { data: floor }] = useSuspenseQueries({ queries: [plantQuery, nightFloorQuery] });
  const { catalog, run } = forecast;
  const [lastChange, setLastChange] = useState<SavedChange | null>(null);

  const nights = bakeNights(forecast);
  const heaviest = heaviestNight(nights);
  const lastNight = nights.at(-1)?.productionDate ?? run.productionDate;
  const idleDays = datesWithoutProduction(nights).map((date) => messages.onDay(format.weekdayInSentence(date)));
  const opened = nights.find(({ productionDate, deliveries }) => productionDate === item && deliveries.length > 0);
  const deliveriesOfHeaviest = format.list((heaviest?.deliveryDates ?? []).map(format.weekdayInSentence));

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          period={text.period(format.dateRange(run.productionDate, lastNight))}
          note={heaviest && heaviest.deliveryDates.length > 1 && text.bakesFor(deliveriesOfHeaviest)}
        >
          {heaviest ? text.heaviest(format.weekday(heaviest.productionDate)) : text.even}
        </Answer>
      }
      panel={
        opened && (
          <NightEditor
            key={opened.productionDate}
            night={opened}
            products={catalog.products}
            forecast={forecast}
            history={forecast.history}
            plant={plant}
            onSaved={setLastChange}
          />
        )
      }
    >
      <div className="has-[p]:mb-3">
        <SavedChangeNotice change={lastChange} onUndone={() => setLastChange(null)} />
      </div>
      <NightChart
        nights={nights}
        heaviest={heaviest}
        beyondTheOven={nightsBeyondTheOven({ ...forecast, plant, floor })}
        products={catalog.products}
      />
      <p className="mt-3 max-w-190 px-1 text-soft sheet:px-0">
        {text.rule(format.weekdayInSentence(run.productionDate))}{" "}
        {idleDays.length > 0 && text.noProduction(format.list(idleDays))}
      </p>
    </WorkArea>
  );
}
