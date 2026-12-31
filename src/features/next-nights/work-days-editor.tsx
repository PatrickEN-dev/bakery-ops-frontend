import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { workDaysQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { ChoiceField } from "@/components/choice-field";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { UndoNotice } from "@/components/undo-notice";
import { addDays, DAYS_PER_WEEK, isRealDate, weekdayOf, type IsoDate, type OtherDate } from "@/domain/calendar";
import { dateProblem, isSameWorkDays, weekProblem } from "@/domain/work-days";
import type { SaveWorkDays } from "@/api/bakery-api";
import { useLocalization } from "@/i18n/localization-provider";

export const WORK_DAYS = "work-days";
const A_MONDAY = "2026-01-05";
const WEEK = Array.from({ length: DAYS_PER_WEEK }, (_, index) => addDays(A_MONDAY, index));
const KINDS = ["closed", "holiday"] as const;

type WorkDaysEditorProps = { nextNight: IsoDate; onSaved: (change: SaveWorkDays) => void };

export function WorkDaysEditor({ nextNight, onSaved }: WorkDaysEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.workDays;
  const { data: saved } = useSuspenseQuery(workDaysQuery);
  const { changeText } = usePanel();
  const [savedAsOpened, setSavedAsOpened] = useState(saved);
  const [draft, setDraft] = useState(saved);
  const [showsProblems, setShowsProblems] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const { restWeekdays, otherDates } = draft;
  const problemOfWeek = weekProblem(draft, nextNight);

  function change(changed: Partial<typeof draft>) {
    const next = { ...draft, ...changed };
    setDraft(next);
    changeText(WORK_DAYS, JSON.stringify(next), JSON.stringify(saved));
  }

  function changeWeekday(weekday: number, isWorked: boolean) {
    const others = restWeekdays.filter((rest) => rest !== weekday);
    change({ restWeekdays: isWorked ? others : [...others, weekday].toSorted() });
  }

  function changeDate(index: number, changed: Partial<OtherDate>) {
    change({ otherDates: otherDates.map((other, at) => (at === index ? { ...other, ...changed } : other)) });
  }

  function remove(index: number) {
    change({ otherDates: otherDates.toSpliced(index, 1) });
    addButton.current?.focus();
  }

  function describeDateProblem(index: number): string | undefined {
    const problem = dateProblem(draft, index, nextNight);
    return problem && showsProblems ? text.problems[problem](format.fullDate(nextNight)) : undefined;
  }

  async function save() {
    const after = { ...draft, otherDates: otherDates.toSorted((a, b) => a.date.localeCompare(b.date)) };
    try {
      await bakeryApi.saveWorkDays({ before: savedAsOpened, after });
    } catch (error) {
      setSavedAsOpened(saved);
      throw error;
    }
    onSaved({ before: savedAsOpened, after });
  }

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      note={text.startsOn(format.fullDate(nextNight))}
      onSubmit={() => setShowsProblems(true)}
      onSave={save}
    >
      <fieldset className="py-2">
        <legend className="font-semibold">{text.weekdays}</legend>
        <p className="mb-2 text-pretty text-soft">{text.rule}</p>
        {problemOfWeek && (
          <p role="alert" className="mb-2 font-medium text-alert">
            {text.problems[problemOfWeek](format.fullDate(nextNight))}
          </p>
        )}
        <ul className="item-cards">
          {WEEK.map((date) => {
            const weekday = weekdayOf(date);
            const isRefused = problemOfWeek !== null && weekday === weekdayOf(nextNight);
            return (
              <li key={weekday}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5">
                  <input
                    type="checkbox"
                    checked={!restWeekdays.includes(weekday)}
                    data-refused={isRefused ? "" : undefined}
                    onChange={(event) => changeWeekday(weekday, event.currentTarget.checked)}
                    className="size-4.5 shrink-0 accent-accent"
                  />
                  {format.weekday(date)}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <h3 className="mt-4 font-semibold">{text.otherDates}</h3>
      <p className="mb-2 text-pretty text-soft">{text.alwaysClosed}</p>
      <ul className="item-cards">
        {otherDates.map(({ date, isClosed }, index) => (
          <li key={index} className="grid gap-3 px-3.5 pt-3 pb-1">
            <TextField
              type="date"
              label={text.date}
              value={date}
              autoFocus={date === ""}
              problem={describeDateProblem(index)}
              onChange={(typed) => changeDate(index, { date: typed })}
            />
            <ChoiceField
              label={text.kind}
              value={isClosed ? "closed" : "holiday"}
              options={KINDS.map((value) => ({ value, label: text.kinds[value] }))}
              onChange={(kind) => changeDate(index, { isClosed: kind === "closed" })}
            />
            <div className="justify-self-start">
              <RemoveButton
                label={isRealDate(date) ? text.removeDate(format.dayAndMonth(date)) : text.removeEmpty}
                isRemoving={false}
                onRemove={() => remove(index)}
              />
            </div>
          </li>
        ))}
      </ul>
      <Button
        ref={addButton}
        variant="quiet"
        onClick={() => change({ otherDates: [...otherDates, { date: "", isClosed: true }] })}
      >
        <Plus aria-hidden="true" className="size-4.5" />
        {text.addDate}
      </Button>
    </EditorPanel>
  );
}

type WorkDaysNoticeProps = { change: SaveWorkDays | null; isReplaced: boolean; onUndone: () => void };

export function WorkDaysNotice({ change, isReplaced, onUndone }: WorkDaysNoticeProps) {
  const { messages } = useLocalization();
  const { data: saved } = useSuspenseQuery(workDaysQuery);
  const canUndo = change !== null && isSameWorkDays(change.after, saved);
  return (
    <UndoNotice
      text={canUndo ? messages.workDays.saved : null}
      isReplaced={isReplaced}
      onUndo={async () => {
        if (change) await bakeryApi.saveWorkDays({ before: change.after, after: change.before });
      }}
      onUndone={onUndone}
    />
  );
}
