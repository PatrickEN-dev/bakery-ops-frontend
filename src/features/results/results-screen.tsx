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
import { countNightsWorked, lossStillToCount, nightsIn, scoreboard } from "@/domain/night-results";
import { countDays, summarizeResults } from "@/domain/results";
import { describeComparedPeriod } from "@/i18n/describe-compared-period";
import { describeTrend } from "@/i18n/describe-trend";
import { useLocalization } from "@/i18n/localization-provider";
import { LossCharts } from "./loss-charts";
import { MarginCharts } from "./margin-charts";
import { ProductionCharts } from "./production-charts";
import { SalesCharts } from "./sales-charts";

const PERIOD_DAYS = [7, 28] as const;
const TOPICS = ["sales", "margin", "losses", "production"] as const;

type Topic = (typeof TOPICS)[number];
type PeriodDays = (typeof PERIOD_DAYS)[number];
type TopicFigure = { value: string; shortValue: string; detail: string | null; isWorse: boolean };

const addressOf = (topic: Topic, days: PeriodDays) => ({ topic, days: String(days), item: null });

export function ResultsScreen() {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.results;
  const { nightScores } = messages;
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
  const nightsWorked = countNightsWorked(pastNights, period, workDays, run.productionDate);
  const counting = nights.length < nightsWorked ? nightScores.counting(nights.length, nightsWorked) : null;
  const daysCounted = countDays(history, period);
  const [firstDate = period.lastDate] = datesIn(period);
  const deliveredUntil = lastDeliveryDay(run.productionDate, useNow());
  const delivered = reported.filter(({ deliveryDate }) => deliveryDate >= firstDate && deliveryDate <= deliveredUntil);
  const missingCount = customersWithoutAnswer(delivered).length;
  const board = scoreboard(nights, catalog, deliveredUntil);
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
  const lastNight = lossStillToCount(pastNights, period);
  const inMoney = (cents: number) => ({ value: format.wholePrice(cents), shortValue: format.shortPrice(cents) });
  const reached = board.measured > 0 ? nightScores.reachedOf(board.reached, board.measured) : nightScores.notWritten;
  const figures: Record<Topic, TopicFigure> = {
    sales: {
      ...inMoney(results.salesCents),
      detail: salesTrend && describeTrend(localization, salesTrend),
      isWorse: results.hasSalesDrop,
    },
    margin: {
      ...inMoney(results.marginCents),
      detail: text.shareOfSales(format.wholePercent(results.marginRate)),
      isWorse: false,
    },
    losses: {
      ...inMoney(results.lossCents),
      detail: lossTrend && describeTrend(localization, lossTrend),
      isWorse: results.hasLossRise,
    },
    production: {
      value: reached,
      shortValue: reached,
      detail: board.measured > 0 ? nightScores.targetsReached : null,
      isWorse: false,
    },
  };

  return (
    <Tabs.Root value={topic} onValueChange={(chosen: Topic) => pushAddress(addressOf(chosen, days))}>
      <div className="mb-3 flex items-start justify-between gap-x-6 gap-y-3 max-sheet:flex-wrap sheet:mb-4">
        <div className="px-1 text-soft sheet:min-h-11 sheet:content-center sheet:px-0">
          <p>{describeComparedPeriod(localization, period, workDays)}</p>
          {missingCount > 0 && <p>{text.withoutAnswer(missingCount, messages.customers(missingCount))}</p>}
          {daysCounted.counted < daysCounted.total && (
            <p>{nightScores.countingDays(daysCounted.counted, daysCounted.total)}</p>
          )}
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
        className="glides mb-3 grid grid-cols-2 rounded-panel bg-side p-1 sheet:mb-4 sheet:grid-cols-4"
      >
        {TOPICS.map((value) => {
          const { value: figure, shortValue, detail, isWorse } = figures[value];
          return (
            <Tabs.Tab
              key={value}
              value={value}
              className="flex min-w-0 flex-col rounded-control px-3 py-2 text-left text-small text-soft hover:text-ink data-active:text-ink sheet:px-5 sheet:py-3.5 sheet:text-body forced-colors:data-active:outline-2 forced-colors:data-active:-outline-offset-2 forced-colors:data-active:outline-[Highlight]"
            >
              <span>{text.topics[value]}</span>
              <b className="text-body whitespace-nowrap text-ink sheet:hidden">{shortValue}</b>
              <b className="text-title text-ink max-sheet:hidden">{figure}</b>
              <span className={cn("text-note max-[22.5rem]:hidden", isWorse ? "font-medium text-alert" : "text-soft")}>
                {detail}
              </span>
            </Tabs.Tab>
          );
        })}
      </Tabs.List>
      <Tabs.Panel value="sales">
        <Arrival key={days}>
          <SalesCharts {...chartsProps} paired={paired} />
        </Arrival>
      </Tabs.Panel>
      <Tabs.Panel value="margin">
        <Arrival key={days}>
          <MarginCharts {...chartsProps} />
        </Arrival>
      </Tabs.Panel>
      <Tabs.Panel value="losses">
        {lastNight && (
          <p className="mb-3 px-1 text-soft sheet:mb-4 sheet:px-0">
            {text.currentRun(
              format.weekdayInSentence(lastNight.productionDate),
              format.dayAndMonth(lastNight.productionDate),
              format.price(lastNight.lossCents),
            )}
          </p>
        )}
        <Arrival key={days}>
          <LossCharts
            {...chartsProps}
            paired={paired}
            pastLosses={pastLosses}
            storeroomLosses={storeroomLosses}
            pastNights={pastNights}
            counting={counting}
          />
        </Arrival>
      </Tabs.Panel>
      <Tabs.Panel value="production">
        <Arrival key={days}>
          <ProductionCharts nights={nights} board={board} totalNights={nightsWorked} deliveredUntil={deliveredUntil} />
        </Arrival>
      </Tabs.Panel>
      <div className="mt-2">
        <SpreadsheetLink leadsToDownload>{text.downloadData}</SpreadsheetLink>
      </div>
    </Tabs.Root>
  );
}
