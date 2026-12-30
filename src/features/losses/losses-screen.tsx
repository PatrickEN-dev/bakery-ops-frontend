"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { catalogQuery, historyQuery, productionRunQuery } from "@/api/queries";
import { ScreenIntro } from "@/components/screen";
import { lastClosedPeriod, recordsIn } from "@/domain/history";
import { lossesByDay, summarizeLosses } from "@/domain/losses";
import { summarizeRunLosses } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DailyLossChart } from "./daily-loss-chart";
import { CustomerLossTable, ProductLossTable } from "./loss-tables";

const LOSS_REPORT_DAYS = 28;

export function LossesScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.losses;
  const [{ data: catalog }, { data: run }, { data: history }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, historyQuery],
  });
  const records = recordsIn(history, lastClosedPeriod(run.productionDate, LOSS_REPORT_DAYS));
  const days = lossesByDay(records);
  const runLosses = run.stage === "dispatched" ? summarizeRunLosses(run.produced, run.dispatched) : null;

  return (
    <>
      <ScreenIntro>
        <p>
          {text.period(
            format.fullDate(days[0]?.deliveryDate ?? run.productionDate),
            format.fullDate(days.at(-1)?.deliveryDate ?? run.productionDate),
          )}
        </p>
        {runLosses && (
          <p>
            {text.currentRun(
              format.fullDate(run.productionDate),
              messages.unitCount(runLosses.lostUnits, format.units(runLosses.lostUnits)),
              format.price(runLosses.lossCents),
            )}
          </p>
        )}
      </ScreenIntro>
      <div className="grid items-start gap-4 sheet:gap-6 desk:grid-cols-[7fr_6fr]">
        <div className="min-w-0 desk:col-span-2">
          <DailyLossChart days={days} summary={summarizeLosses(records)} />
        </div>
        <ProductLossTable products={catalog.products} records={records} />
        <CustomerLossTable customers={catalog.customers} records={records} />
      </div>
    </>
  );
}
