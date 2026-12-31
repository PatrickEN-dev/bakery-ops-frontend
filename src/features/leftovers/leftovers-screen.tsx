"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { bakeryApi } from "@/api/client";
import { catalogQuery, historyQuery, pastNightsQuery, productionRunQuery, workDaysQuery } from "@/api/queries";
import { replaceAddress } from "@/components/address";
import { Answer } from "@/components/answer";
import { Arrival } from "@/components/arrival";
import { ChoiceField } from "@/components/choice-field";
import { usePanelState } from "@/components/side-panel/panel-provider";
import { usePanel } from "@/components/side-panel/use-panel";
import { UndoNotice } from "@/components/undo-notice";
import { useNow } from "@/components/use-now";
import { WorkArea } from "@/components/work-area";
import type { IsoDate } from "@/domain/calendar";
import {
  isSameAnswer,
  leftoverDates,
  leftoversByCustomer,
  returnedWithDefect,
  summarizeLeftovers,
  type LeftoversChange,
} from "@/domain/leftovers";
import { totalUnits } from "@/domain/production-run";
import { lotsReceived } from "@/domain/received-lots";
import { shareOf } from "@/domain/share";
import { usualLeftUnits } from "@/domain/usual-leftovers";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { LeftoversEditor } from "./leftovers-editor";
import { LeftoversList } from "./leftovers-list";

const DAY_PARAMETER = "day";

export function LeftoversScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.leftovers;
  const { item } = usePanel();
  const { draft, setDeparture } = usePanelState();
  const chosenDate = useSearchParams().get(DAY_PARAMETER);
  const [{ data: catalog }, { data: run }, { data: history }, { data: nights }, { data: workDays }] =
    useSuspenseQueries({
      queries: [catalogQuery(language), productionRunQuery, historyQuery, pastNightsQuery, workDaysQuery],
    });
  const [lastChange, setLastChange] = useState<LeftoversChange | null>(null);

  const { productionDate } = run;
  const dates = leftoverDates(history, productionDate, useNow());
  const [lastDate = productionDate] = dates;
  const deliveryDate = dates.find((date) => date === chosenDate) ?? lastDate;
  const onDay = messages.onDay(format.weekdayInSentence(deliveryDate));
  const reported = leftoversByCustomer(history, deliveryDate);
  const defective = returnedWithDefect(history, deliveryDate);
  const customers = catalog.customers
    .flatMap(({ id, name }) => {
      const customer = reported.find(({ customerId }) => customerId === id);
      const { items = [] } = defective.find(({ customerId }) => customerId === id) ?? {};
      return customer ? { ...customer, name, defectiveUnits: totalUnits(items) } : [];
    })
    .toSorted((a, b) => Number(a.items !== null) - Number(b.items !== null));
  const opened = customers.find(({ customerId }) => customerId === item);
  const { left, leftUnits, receivedUnits, answeredCount, missingCount } = summarizeLeftovers(customers);
  const changed = customers.find(({ customerId }) => customerId === lastChange?.customerId);
  const canUndo = changed && lastChange?.deliveryDate === deliveryDate && isSameAnswer(changed.items, lastChange.after);

  const describeAnswers = () =>
    [
      answeredCount > 0 &&
        text.shareOfReceived(
          answeredCount,
          messages.customers(answeredCount),
          format.percent(shareOf(leftUnits, receivedUnits)),
        ),
      missingCount > 0 && text.missing(missingCount, messages.customers(missingCount)),
    ]
      .filter(Boolean)
      .join(" ");

  function changeDate(date: IsoDate) {
    const leave = () => replaceAddress({ [DAY_PARAMETER]: date, item: null });
    if (draft) setDeparture({ leave });
    else leave();
  }

  async function undo() {
    if (!lastChange) return;
    const { before, after, ...delivery } = lastChange;
    await bakeryApi.recordLeftovers({ ...delivery, productionDate, before: after, after: before });
  }

  return (
    <WorkArea
      usesFullWidth
      answer={
        <Answer note={describeAnswers()}>
          {answeredCount > 0
            ? text.leftOn(text.left(leftUnits, describeQuantities(localization, left, catalog.products)), onDay)
            : text.nobodyAnswered(onDay)}
        </Answer>
      }
      panel={
        opened && (
          <LeftoversEditor
            key={`${deliveryDate}/${opened.customerId}`}
            customer={opened}
            deliveryDate={deliveryDate}
            productionDate={productionDate}
            products={catalog.products}
            usualUnits={usualLeftUnits(history, { deliveryDate, customerId: opened.customerId }, workDays)}
            lots={lotsReceived({ deliveryDate, customerId: opened.customerId }, { nights, catalog, history, workDays })}
            onSaved={setLastChange}
          />
        )
      }
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 max-sheet:mb-2">
        <div className="w-full sheet:w-64">
          <ChoiceField
            label={text.delivery}
            options={dates.map((date) => ({ value: date, label: format.dateInSentence(date) }))}
            value={deliveryDate}
            onChange={changeDate}
          />
        </div>
        <div className="flex items-center sheet:min-h-11">
          <UndoNotice
            text={canUndo ? text.saved(changed.name) : null}
            onUndo={undo}
            onUndone={() => setLastChange(null)}
          />
        </div>
      </div>
      <Arrival key={deliveryDate}>
        <LeftoversList customers={customers} />
      </Arrival>
      <p className="mt-3 max-w-160 px-1 text-soft sheet:px-0">{text.rule}</p>
    </WorkArea>
  );
}
