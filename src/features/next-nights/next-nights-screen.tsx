"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useState } from "react";
import type { SaveWorkDays } from "@/api/bakery-api";
import { nightFloorQuery, planNotesQuery, plantQuery } from "@/api/queries";
import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { SavedChangeNotice, type SavedChange } from "@/components/saved-change-notice";
import { WorkArea } from "@/components/work-area";
import { nightsBeyondTheOven } from "@/domain/attention";
import { bakeNights, datesWithoutProduction, heaviestNight } from "@/domain/bake-nights";
import { noteOf } from "@/domain/planning";
import { nextNightAfter } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { NightChart } from "./night-chart";
import { NightEditor } from "./night-editor";
import { WEEK, WeekBreadsPanel, WeekBreadsRow } from "./week-breads";
import { WORK_DAYS, WorkDaysEditor, WorkDaysNotice } from "./work-days-editor";

type Notice = { kind: "plan"; change: SavedChange } | { kind: "work-days"; change: SaveWorkDays };

export function NextNightsScreen() {
  const { messages, format } = useLocalization();
  const text = messages.nextNights;
  const { item, triggerFor } = usePanel();
  const forecast = useForecast();
  const [{ data: plant }, { data: floor }, { data: planNotes }] = useSuspenseQueries({
    queries: [plantQuery, nightFloorQuery, planNotesQuery],
  });
  const { catalog, run, workDays } = forecast;
  const [notice, setNotice] = useState<Notice | null>(null);

  const nights = bakeNights(forecast);
  const heaviest = heaviestNight(nights);
  const lastNight = nights.at(-1)?.productionDate ?? run.productionDate;
  const idleDays = datesWithoutProduction(nights).map((date) => messages.onDay(format.weekdayInSentence(date)));
  const opened = nights.find(({ productionDate, deliveries }) => productionDate === item && deliveries.length > 0);
  const deliveriesOfHeaviest = format.list((heaviest?.deliveryDates ?? []).map(format.weekdayInSentence));

  function findPanel() {
    if (item === WEEK) return <WeekBreadsPanel nights={nights} products={catalog.products} />;
    if (item === WORK_DAYS) {
      return (
        <WorkDaysEditor
          nextNight={nextNightAfter(run)}
          onSaved={(change) => setNotice({ kind: "work-days", change })}
        />
      );
    }
    return (
      opened && (
        <NightEditor
          key={opened.productionDate}
          night={opened}
          products={catalog.products}
          forecast={forecast}
          history={forecast.history}
          plant={plant}
          savedNote={noteOf(planNotes, opened.productionDate)}
          onSaved={(change) => setNotice({ kind: "plan", change })}
        />
      )
    );
  }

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
      panel={findPanel()}
    >
      <div className="has-[p]:mb-3">
        <SavedChangeNotice
          change={notice?.kind === "plan" ? notice.change : null}
          isReplaced={notice !== null}
          onUndone={() => setNotice(null)}
        />
        <WorkDaysNotice
          change={notice?.kind === "work-days" ? notice.change : null}
          isReplaced={notice !== null}
          onUndone={() => setNotice(null)}
        />
      </div>
      <NightChart
        nights={nights}
        heaviest={heaviest}
        beyondTheOven={nightsBeyondTheOven({ ...forecast, plant, floor })}
        planNotes={planNotes}
        products={catalog.products}
        workDays={workDays}
      />
      <WeekBreadsRow nights={nights} products={catalog.products} />
      <p className="mt-3 max-w-190 px-1 text-soft sheet:px-0">
        {text.rule(format.weekdayInSentence(run.productionDate))}{" "}
        {idleDays.length > 0 && text.noProduction(format.list(idleDays))}{" "}
        <Button variant="link" {...triggerFor(WORK_DAYS)} className="-my-3">
          {messages.workDays.title}
        </Button>
      </p>
    </WorkArea>
  );
}
