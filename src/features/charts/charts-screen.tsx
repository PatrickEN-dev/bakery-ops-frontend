"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useSuspenseQueries } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { catalogQuery, historyQuery, productionRunQuery } from "@/api/queries";
import { SegmentedControl } from "@/components/segmented-control";
import { datesIn, lastClosedPeriod, periodBefore, recordsIn } from "@/domain/history";
import { summarizeLosses } from "@/domain/losses";
import { summarizeRunLosses } from "@/domain/production-run";
import { summarizeEarnings, trendBetween, type Trend } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { EarningCharts } from "./earning-charts";
import { LossCharts } from "./loss-charts";
import { SalesCharts } from "./sales-charts";

const PERIOD_DAYS = [7, 14, 28] as const;
const TOPICS = ["sales", "earnings", "losses"] as const;

type Topic = (typeof TOPICS)[number];

export function ChartsScreen() {
  const { language, messages, format } = useLocalization();
  const text = messages.charts;
  const [days, setDays] = useState<(typeof PERIOD_DAYS)[number]>(28);
  const requestedTopic = useSearchParams().get("topic");
  const topic = TOPICS.find((candidate) => candidate === requestedTopic) ?? "sales";
  const [{ data: catalog }, { data: run }, { data: history }] = useSuspenseQueries({
    queries: [catalogQuery(language), productionRunQuery, historyQuery],
  });
  const period = lastClosedPeriod(run.productionDate, days);
  const [firstDate = period.lastDate] = datesIn(period);
  const records = recordsIn(history, period);
  const recordsBefore = recordsIn(history, periodBefore(period));
  const { salesCents, leftCents } = summarizeEarnings(records);
  const lossCents = summarizeLosses(records).totalLossCents;
  const trendText = (trend: Trend | null) =>
    trend && text.trend(trend.direction, format.wholePercent(Math.abs(trend.rate)));
  const chartsProps = { catalog, history, period };
  const closedRunLoss = run.stage === "dispatched" ? summarizeRunLosses(run.produced, run.dispatched) : null;
  const totals: Record<Topic, { cents: number; detail: string | null }> = {
    sales: {
      cents: salesCents,
      detail: trendText(trendBetween(summarizeEarnings(recordsBefore).salesCents, salesCents)),
    },
    earnings: {
      cents: leftCents,
      detail: text.shareOfSales(format.wholePercent(shareOf(leftCents, salesCents))),
    },
    losses: {
      cents: lossCents,
      detail: trendText(trendBetween(summarizeLosses(recordsBefore).totalLossCents, lossCents)),
    },
  };

  return (
    <Tabs.Root value={topic} onValueChange={(chosen: Topic) => window.history.pushState(null, "", `?topic=${chosen}`)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 sheet:mb-4">
        <p className="px-1 text-soft sheet:px-0">{format.dateRange(firstDate, period.lastDate)}</p>
        <SegmentedControl
          legend={text.periodLabel}
          options={PERIOD_DAYS.map((value) => ({ value, label: text.days(value) }))}
          value={days}
          onChange={setDays}
        />
      </div>
      <Tabs.List
        aria-label={messages.screens.charts}
        className="mb-3 grid grid-cols-3 rounded-panel bg-side p-1 sheet:mb-4"
      >
        {TOPICS.map((value) => (
          <Tabs.Tab
            key={value}
            value={value}
            className="flex min-w-0 flex-col rounded-control px-2 py-2 text-left text-small text-soft hover:text-ink data-active:bg-white data-active:text-ink data-active:shadow-raised sheet:px-5 sheet:py-3.5 sheet:text-body forced-colors:data-active:outline-2 forced-colors:data-active:-outline-offset-2 forced-colors:data-active:outline-[Highlight]"
          >
            <span>{text.topics[value]}</span>
            <b className="text-body whitespace-nowrap text-ink sheet:hidden">
              {format.shortPrice(totals[value].cents)}
            </b>
            <b className="text-title text-ink max-sheet:hidden">{format.wholePrice(totals[value].cents)}</b>
            <span className="text-note text-soft max-[22.5rem]:hidden">{totals[value].detail}</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value="sales">
        <SalesCharts {...chartsProps} key={days} />
      </Tabs.Panel>
      <Tabs.Panel value="earnings">
        <EarningCharts {...chartsProps} />
      </Tabs.Panel>
      <Tabs.Panel value="losses">
        {closedRunLoss && (
          <p className="mb-3 px-1 text-soft sheet:mb-4 sheet:px-0">
            {text.currentRun(format.fullDate(run.productionDate), format.price(closedRunLoss.lossCents))}
          </p>
        )}
        <LossCharts {...chartsProps} key={days} />
      </Tabs.Panel>
    </Tabs.Root>
  );
}
