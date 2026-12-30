"use client";

import { useSuspenseQueries } from "@tanstack/react-query";
import { catalogQuery, historyQuery, productionRunQuery } from "@/api/queries";
import { customerLoss, lossesByDay, recordsInLossReport, summarizeLosses } from "@/domain/losses";
import { summarizeRunLosses } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { DailyLossChart } from "./daily-loss-chart";
import { CustomerLossTable, ProductLossTable } from "./loss-tables";

export function LossesScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.losses;
  const [{ data: catalog }, { data: run }, { data: history }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, historyQuery],
  });
  const records = recordsInLossReport(history, run.productionDate);
  const days = lossesByDay(records);
  const { productionLossCents, salesLossCents, totalLossCents } = summarizeLosses(records);
  const currentLosses =
    run.stage === "dispatched" ? summarizeRunLosses(run.produced, run.dispatched) : null;

  return (
    <>
      <p className="px-4 text-product sheet:px-8">
        {text.period(
          format.fullDate(days[0]?.deliveryDate ?? run.productionDate),
          format.fullDate(days.at(-1)?.deliveryDate ?? run.productionDate),
        )}
      </p>
      <p className="px-4 pt-3 sheet:px-8">
        {text.total(
          format.price(totalLossCents),
          format.price(productionLossCents),
          format.price(salesLossCents),
        )}
      </p>
      {currentLosses && (
        <p className="max-w-200 px-4 pt-1 sheet:px-8">
          {text.currentRun(
            format.fullDate(run.productionDate),
            messages.unitCount(currentLosses.lostUnits, format.units(currentLosses.lostUnits)),
            format.price(currentLosses.lossCents),
          )}
        </p>
      )}
      <DailyLossChart days={days} />
      <div className="grid items-start gap-12 px-4 pt-12 sheet:px-8 wide:grid-cols-[3fr_2fr] wide:gap-20">
        <ProductLossTable products={catalog.products} records={records} />
        <CustomerLossTable customers={catalog.customers} losses={catalog.customers.map(({ id }) => customerLoss(records, id))} />
      </div>
    </>
  );
}
