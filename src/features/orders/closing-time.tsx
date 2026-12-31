import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { orderDeadlineQuery, plantQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { UndoNotice } from "@/components/undo-notice";
import { useNow } from "@/components/use-now";
import type { Product } from "@/domain/catalog";
import { nightStart } from "@/domain/night-start";
import { haveOrdersClosed } from "@/domain/order-deadline";
import { ovenProgram } from "@/domain/oven-program";
import { clockOf, minutesOfClock } from "@/domain/plant";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

export const CLOSING_TIME = "closing-time";
const TIME_FIELD = "time";

export type ClosingTimeChange = { before: number; after: number };

type NightOfOrders = { run: ProductionRun; products: Product[] };

function useFirstDough({ run, products }: NightOfOrders): number | null {
  const { data: plant } = useSuspenseQuery(plantQuery);
  return nightStart(ovenProgram(run, products, plant), products, plant)?.firstDoughAt ?? null;
}

export function ClosingTime({ run, products }: NightOfOrders) {
  const { messages, format } = useLocalization();
  const text = messages.orderPlanning.closing;
  const { triggerFor } = usePanel();
  const { data: deadline } = useSuspenseQuery(orderDeadlineQuery);
  const firstDoughAt = useFirstDough({ run, products });
  const isClosed = haveOrdersClosed(run.productionDate, deadline, useNow());
  const missesTheDough = !isClosed && firstDoughAt !== null && firstDoughAt < deadline.closesAt;
  const time = format.time(deadline.closesAt);
  return (
    <>
      {isClosed ? text.closed(time) : text.until(time)}{" "}
      {missesTheDough && `${messages.returns.orders.firstDough(format.time(firstDoughAt))} `}
      <Button variant="link" {...triggerFor(CLOSING_TIME)} className="-my-3 mr-2">
        {text.change}
      </Button>
    </>
  );
}

type ClosingTimeEditorProps = NightOfOrders & { onSaved: (change: ClosingTimeChange) => void };

export function ClosingTimeEditor({ run, products, onSaved }: ClosingTimeEditorProps) {
  const { messages, format } = useLocalization();
  const text = messages.orderPlanning.closing;
  const { data: deadline } = useSuspenseQuery(orderDeadlineQuery);
  const { texts, changeText } = usePanel();
  const [closesAtAsOpened, setClosesAtAsOpened] = useState(deadline.closesAt);
  const savedClock = clockOf(deadline.closesAt);
  const typed = texts[TIME_FIELD] ?? savedClock;
  const closesAt = minutesOfClock(typed);
  const firstDoughAt = useFirstDough({ run, products });
  const describeFirstDough = (startsAt: number) => {
    const describe = closesAt !== null && closesAt > startsAt ? text.tooLate : text.firstDough;
    return describe(format.time(startsAt));
  };

  async function save() {
    if (closesAt === null) return;
    const change = { before: closesAtAsOpened, after: closesAt };
    try {
      await bakeryApi.saveClosingTime(change);
    } catch (error) {
      setClosesAtAsOpened(deadline.closesAt);
      throw error;
    }
    onSaved(change);
  }

  return (
    <EditorPanel
      title={text.title}
      saveLabel={text.save}
      note={firstDoughAt === null ? undefined : describeFirstDough(firstDoughAt)}
      onSave={save}
    >
      <TextField
        type="time"
        label={text.time}
        value={typed}
        isEdited={typed !== savedClock}
        problem={closesAt === null ? messages.shopFloor.plant.noTime : undefined}
        hint={text.rule}
        onChange={(clock) => changeText(TIME_FIELD, clock, savedClock)}
      />
    </EditorPanel>
  );
}

type ClosingTimeNoticeProps = { change: ClosingTimeChange | null; isReplaced: boolean; onUndone: () => void };

export function ClosingTimeNotice({ change, isReplaced, onUndone }: ClosingTimeNoticeProps) {
  const { messages, format } = useLocalization();
  const { data: deadline } = useSuspenseQuery(orderDeadlineQuery);
  const canUndo = change !== null && change.after === deadline.closesAt;
  return (
    <UndoNotice
      text={canUndo ? messages.orderPlanning.closing.saved(format.time(change.after)) : null}
      isReplaced={isReplaced}
      onUndo={async () => {
        if (change) await bakeryApi.saveClosingTime({ before: change.after, after: change.before });
      }}
      onUndone={onUndone}
    />
  );
}
