"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  catalogQuery,
  historyQuery,
  pastLossesQuery,
  pastNightsQuery,
  productionRunQuery,
  storeroomLossesQuery,
  workDaysQuery,
} from "@/api/queries";
import { pushAddress, replaceAddress } from "@/components/address";
import { Arrival } from "@/components/arrival";
import { cn } from "@/components/cn";
import { SegmentedControl } from "@/components/segmented-control";
import { SpreadsheetLink } from "@/components/spreadsheet-link";
import { useNow } from "@/components/use-now";
import { isRegular, type Customer } from "@/domain/catalog";
import {
  comparableSales,
  datesIn,
  hasSales,
  lastClosedPeriod,
  lastDeliveryDay,
  pairedSales,
  PAST_SPECIAL_ORDERS,
} from "@/domain/history";
import { customersWithoutAnswer } from "@/domain/leftovers";
import { nightsIn } from "@/domain/night-results";
import { summarizeRunLosses } from "@/domain/production-run";
import { summarizeResults } from "@/domain/results";
import { describeComparedPeriod } from "@/i18n/describe-compared-period";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { LossCharts } from "./loss-charts";
import { MarginCharts } from "./margin-charts";
import { SalesCharts } from "./sales-charts";

const PERIOD_DAYS = [7, 28] as const;
const TOPICS = ["sales", "margin", "losses"] as const;

type Topic = (typeof TOPICS)[number];
type PeriodDays = (typeof PERIOD_DAYS)[number];

const addressOf = (topic: Topic, days: PeriodDays) => ({ topic, days: String(days), item: null });

export function ResultsScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.results;
  const address = useSearchParams();
  const topic = TOPICS.find((candidate) => candidate === address.get("topic")) ?? "sales";
  const days = PERIOD_DAYS.find((candidate) => String(candidate) === address.get("days")) ?? PERIOD_DAYS[0];
  const [
    { data: catalog },
    { data: run },
    { data: reported },
    { data: pastLosses },
    { data: pastNights },
    { data: storeroomLosses },
    { data: workDays },
  ] = useSuspenseQueries({
    queries: [
      catalogQuery(language),
      productionRunQuery,
      historyQuery,
      pastLossesQuery,
      pastNightsQuery,
      storeroomLossesQuery,
      workDaysQuery,
    ],
  });
  const period = lastClosedPeriod(reported, run.productionDate, days);
  const history = comparableSales(reported, period);
  const paired = pairedSales(reported, period);
  const nights = nightsIn(pastNights, period);
  const [firstDate = period.lastDate] = datesIn(period);
  const deliveredUntil = lastDeliveryDay(run.productionDate, useNow());
  const delivered = reported.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate <= deliveredUntil);
  const missingCount = customersWithoutAnswer(delivered).length;
  const results = summarizeResults(history, period, paired);
  const { salesTrend, lossTrend } = results;
  const specialOrders: Customer = {
    id: PAST_SPECIAL_ORDERS,
    name: messages.segments["special-order"],
    shortName: messages.segments["special-order"],
    segment: "special-order",
  };
  const buyers = catalog.customers.filter((customer) => isRegular(customer) && hasSales(history, customer.id));
  const customers = [...buyers, specialOrders];
  const chartsProps = { catalog: { ...catalog, customers }, history, period };
  const closedRunLoss =
    run.stage === "dispatched" ? summarizeRunLosses(run.produced, run.dispatched, run.losses) : null;
  const totals: Record<Topic, { cents: number; detail: string | null; isWorse: boolean }> = {
    sales: {
      cents: results.salesCents,
      detail: salesTrend && describeTrend(localization, salesTrend),
      isWorse: results.hasSalesDrop,
    },
    margin: {
      cents: results.marginCents,
      detail: text.shareOfSales(format.wholePercent(results.marginRate)),
      isWorse: false,
    },
    losses: {
      cents: results.lossCents,
      detail: lossTrend && describeTrend(localization, lossTrend),
      isWorse: results.hasLossRise,
    },
  };

  return (
    <Tabs.Root value={topic} onValueChange={(chosen: Topic) => pushAddress(addressOf(chosen, days))}>
      <div className="mb-3 flex items-start justify-between gap-x-6 gap-y-3 max-sheet:flex-wrap sheet:mb-4">
        <div className="px-1 text-soft sheet:min-h-11 sheet:content-center sheet:px-0">
          <p>{describeComparedPeriod(localization, period, workDays)}</p>
          {missingCount > 0 && <p>{text.withoutAnswer(missingCount, messages.customers(missingCount))}</p>}
        </div>
        <SegmentedControl
          legend={text.periodLabel}
          options={PERIOD_DAYS.map((value) => ({ value, label: text.days(value) }))}
          value={days}
          onChange={(chosen) => replaceAddress(addressOf(topic, chosen))}
        />
      </div>
      <Tabs.List
        aria-label={messages.screens.results}
        className="glides mb-3 grid grid-cols-3 rounded-panel bg-side p-1 sheet:mb-4"
      >
        {TOPICS.map((value) => {
          const { cents, detail, isWorse } = totals[value];
          return (
            <Tabs.Tab
              key={value}
              value={value}
              className="flex min-w-0 flex-col rounded-control px-1.25 py-2 text-left text-small text-soft hover:text-ink data-active:text-ink sheet:px-5 sheet:py-3.5 sheet:text-body forced-colors:data-active:outline-2 forced-colors:data-active:-outline-offset-2 forced-colors:data-active:outline-[Highlight]"
            >
              <span>{text.topics[value]}</span>
              <b className="text-body whitespace-nowrap text-ink sheet:hidden">{format.shortPrice(cents)}</b>
              <b className="text-title text-ink max-sheet:hidden">{format.wholePrice(cents)}</b>
              <span className={cn("text-note max-[22.5rem]:hidden", isWorse ? "font-medium text-alert" : "text-soft")}>
                {detail}
              </span>
            </Tabs.Tab>
          );
        })}
      </Tabs.List>
      <Tabs.Panel value="sales">
        <Arrival key={days}>
          <SalesCharts {...chartsProps} paired={paired} nights={nights} />
        </Arrival>
      </Tabs.Panel>
      <Tabs.Panel value="margin">
        <Arrival key={days}>
          <MarginCharts {...chartsProps} />
        </Arrival>
      </Tabs.Panel>
      <Tabs.Panel value="losses">
        {closedRunLoss && closedRunLoss.lossCents > 0 && (
          <p className="mb-3 px-1 text-soft sheet:mb-4 sheet:px-0">
            {text.currentRun(
              format.weekdayInSentence(run.productionDate),
              format.dayAndMonth(run.productionDate),
              format.price(closedRunLoss.lossCents),
            )}
          </p>
        )}
        <Arrival key={days}>
          <LossCharts
            {...chartsProps}
            paired={paired}
            pastLosses={pastLosses}
            storeroomLosses={storeroomLosses}
            nights={nights}
          />
        </Arrival>
      </Tabs.Panel>
      <div className="mt-2">
        <SpreadsheetLink leadsToDownload>{text.downloadData}</SpreadsheetLink>
      </div>
    </Tabs.Root>
  );
}
