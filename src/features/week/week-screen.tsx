"use client";

import { useState } from "react";
import { useIngredientNeeds } from "@/api/use-ingredient-needs";
import { Answer } from "@/components/answer";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice, type UndoableChange } from "@/components/undo-notice";
import { WorkArea } from "@/components/work-area";
import { bakeNights, heaviestNight } from "@/domain/bake-nights";
import { addDays } from "@/domain/calendar";
import { PLANNED_DELIVERY_DAYS } from "@/domain/planning";
import { useLocalization } from "@/i18n/localization-provider";
import { NightChart } from "./night-chart";
import { NightEditor } from "./night-editor";

export function WeekScreen() {
  const { messages, format } = useLocalization();
  const text = messages.week;
  const { item } = usePanel();
  const { catalog, run, needs, forecast } = useIngredientNeeds();
  const [lastChange, setLastChange] = useState<UndoableChange | null>(null);

  const nights = bakeNights(run, forecast.plannedDeliveries);
  const heaviest = heaviestNight(nights);
  const opened = nights.find(({ productionDate, deliveries }) => productionDate === item && deliveries.length > 0);
  const deliveriesOfHeaviest = format.list((heaviest?.deliveryDates ?? []).map(format.weekdayInSentence));

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer
          period={text.period(
            format.dateRange(addDays(run.productionDate, 1), addDays(run.productionDate, PLANNED_DELIVERY_DAYS)),
          )}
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
            needs={needs}
            onSaved={setLastChange}
          />
        )
      }
    >
      <UndoNotice change={lastChange} onUndone={() => setLastChange(null)} />
      <NightChart nights={nights} heaviest={heaviest} />
      <p className="mt-3 max-w-190 px-1 text-soft sheet:px-0">
        {text.rule(format.weekdayInSentence(run.productionDate))}
      </p>
    </WorkArea>
  );
}
