"use client";

import { useForecast } from "@/api/use-forecast";
import { Answer } from "@/components/answer";
import { AboutDemo } from "@/components/shell/about-demo";
import { bakeNights } from "@/domain/bake-nights";
import { describeNightPeriod } from "@/i18n/describe-night-period";
import { useLocalization } from "@/i18n/localization-provider";
import { AttentionList } from "./attention-list";
import { describeNight } from "./describe-night";
import { LastDays } from "./last-days";
import { NightProgress } from "./night-progress";

export function HomeScreen() {
  const localization = useLocalization();
  const { catalog, history, ...plan } = useForecast();
  const forecast = { catalog, ...plan };
  const { run, plannedDeliveries } = forecast;
  const [, nextNight] = bakeNights(run, plannedDeliveries, catalog.products);
  const { title, note } = describeNight(localization, { forecast, customers: catalog.customers, history, nextNight });

  return (
    <div className="grid gap-6 sheet:gap-9">
      <div className="grid gap-4 sheet:gap-6">
        <Answer period={describeNightPeriod(localization, run.productionDate)} note={note}>
          {title}
        </Answer>
        <NightProgress forecast={forecast} />
      </div>
      <AttentionList forecast={forecast} catalog={catalog} history={history} />
      <LastDays productionDate={run.productionDate} history={history} />
      <AboutDemo className="min-h-11 justify-self-start px-1 text-small text-soft sheet:hidden" />
    </div>
  );
}
