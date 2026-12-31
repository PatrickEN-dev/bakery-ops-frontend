import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { Suspense } from "react";
import { bakeryApi } from "@/api/client";
import { upkeepQuery } from "@/api/queries";
import { useForecast } from "@/api/use-forecast";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { NumberRow } from "@/components/side-panel/number-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { useNow } from "@/components/use-now";
import { bakeNights } from "@/domain/bake-nights";
import { bakeryDateOf } from "@/domain/calendar";
import { dueOn, isOverdue, lightestNight, MAX_UPKEEP_DAYS, type Upkeep, type UpkeepTask } from "@/domain/upkeep";
import { useLocalization } from "@/i18n/localization-provider";
import { Facts } from "./facts";

const EVERY_DAYS = "every-days";

export function UpkeepPanel({ task }: { task: UpkeepTask }) {
  const { data: upkeep } = useSuspenseQuery(upkeepQuery);
  const opened = upkeep.find((one) => one.task === task);
  return opened && <UpkeepEditor upkeep={opened} />;
}

function UpkeepEditor({ upkeep }: { upkeep: Upkeep }) {
  const { messages, format } = useLocalization();
  const text = messages.plantCare.upkeep;
  const { changes, change, valueSeen } = usePanel();
  const today = bakeryDateOf(useNow());
  const everyDays = changes[EVERY_DAYS] ?? upkeep.everyDays;
  const last = upkeep.doneOn.at(-1);
  const due = dueOn({ ...upkeep, everyDays });
  const isDoneToday = last === today;

  const mark = useMutation({
    mutationFn: () => {
      const doneOn = isDoneToday ? upkeep.doneOn.slice(0, -1) : [...upkeep.doneOn, today];
      return bakeryApi.saveUpkeep({ before: upkeep, after: { ...upkeep, doneOn } });
    },
  });

  async function save() {
    const everyDaysSeen = valueSeen(EVERY_DAYS, upkeep.everyDays) ?? upkeep.everyDays;
    await bakeryApi.saveUpkeep({ before: { ...upkeep, everyDays: everyDaysSeen }, after: { ...upkeep, everyDays } });
  }

  const facts: [name: string, value: string][] = [
    [text.last, last === undefined ? text.never : format.dateInSentence(last)],
  ];
  if (due !== null) {
    facts.push([isOverdue(due, today) ? text.wasDue : text.next, format.dateInSentence(due)]);
  }

  return (
    <EditorPanel
      title={text.tasks[upkeep.task]}
      saveLabel={text.save}
      savedValues={{ [EVERY_DAYS]: upkeep.everyDays }}
      onSave={save}
    >
      <Facts facts={facts} />
      {upkeep.task === "cold-room-cleaning" && !isDoneToday && (
        <Suspense>
          <LightestNight />
        </Suspense>
      )}
      <div className="flex flex-wrap items-center gap-x-4 py-3">
        <p role="status" className="font-medium empty:hidden">
          {isDoneToday && text.marked}
        </p>
        <Button
          variant={isDoneToday ? "quiet" : "secondary"}
          focusableWhenDisabled
          disabled={mark.isPending}
          onClick={() => mark.mutate()}
        >
          {isDoneToday && <Undo2 aria-hidden="true" className="size-4" />}
          {isDoneToday ? messages.undo : text.doneToday}
        </Button>
      </div>
      <NumberRow
        kind="days"
        name={text.everyDays}
        label={text.everyDays}
        note={text.everyDaysNote}
        value={everyDays}
        maximum={MAX_UPKEEP_DAYS}
        savedValue={upkeep.everyDays}
        savedText={format.units(upkeep.everyDays)}
        onChange={(typed, isRefused) => change(EVERY_DAYS, typed, upkeep.everyDays, isRefused)}
      />
    </EditorPanel>
  );
}

function LightestNight() {
  const { messages, format } = useLocalization();
  const forecast = useForecast();
  const { productionDate, stage } = forecast.run;
  const nights = bakeNights(forecast).filter((night) => stage === "open" || night.productionDate !== productionDate);
  const lightest = lightestNight(nights);
  return (
    lightest && (
      <p className="pt-3 text-soft">
        {messages.plantCare.upkeep.lightestNight(format.dateInSentence(lightest.productionDate))}
      </p>
    )
  );
}
