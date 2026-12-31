import { useId, useState } from "react";
import { cn } from "@/components/cn";
import { RowList } from "@/components/row-list";
import { ShowAllButton } from "@/components/show-all-button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { RowIcon } from "@/components/side-panel/item-row";
import { useNow } from "@/components/use-now";
import { findAttention } from "@/domain/attention";
import type { Catalog } from "@/domain/catalog";
import type { ReportedDelivery } from "@/domain/history";
import type { NightFloor } from "@/domain/night-floor";
import type { PastNight } from "@/domain/past-night";
import type { Plant } from "@/domain/plant";
import { quantitiesBeyond } from "@/domain/production-run";
import { missingToPick, type Forecast } from "@/domain/purchasing";
import type { Upkeep } from "@/domain/upkeep";
import { useLocalization } from "@/i18n/localization-provider";
import { describeAttention } from "./describe-attention";

const ROWS_SHOWN = 6;

type AttentionListProps = {
  forecast: Forecast;
  catalog: Catalog;
  history: ReportedDelivery[];
  plant: Plant;
  floor: NightFloor;
  nights: PastNight[];
  upkeep: Upkeep[];
};

export function AttentionList({ forecast, catalog, history, plant, floor, nights, upkeep }: AttentionListProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.home;
  const headingId = useId();
  const now = useNow();
  const [showsAll, setShowsAll] = useState(false);
  const deliveryDays = format.list(forecast.run.deliveryDates.map(format.weekdayInSentence));
  const { customers } = catalog;
  const attention = findAttention({ ...forecast, customers, history, plant, floor, nights, upkeep, now });
  const rows = attention.map((item) => describeAttention(localization, item, catalog, deliveryDays));

  const { run } = forecast;
  const madeLess = run.stage === "produced" && quantitiesBeyond(run.orders, run.produced).length > 0;
  const hasProblemInTheNight = madeLess || missingToPick(forecast).length > 0;
  if (rows.length === 0 && hasProblemInTheNight) return null;
  if (rows.length === 0) {
    return (
      <section aria-labelledby={headingId} className="px-1 sheet:px-0">
        <h2 id={headingId} className="text-section font-semibold">
          {text.nothingToCheck}
        </h2>
        <p className="mt-0.5 text-soft">{text.weekIsCovered}</p>
      </section>
    );
  }
  const othersCount = rows.length - ROWS_SHOWN;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-2 px-1 text-section font-semibold sheet:mb-3 sheet:px-0">
        {text.attention}
      </h2>
      <RowList className="wait-1">
        {(showsAll ? rows : rows.slice(0, ROWS_SHOWN)).map(({ fact, reason, page, item, isUrgent }) => (
          <li key={`${fact} ${item}`}>
            <GuardedLink
              href={`/${language}${page}${item ? `${page.includes("?") ? "&" : "?"}item=${item}` : ""}`}
              className="group/row flex min-h-15 items-center gap-3 rounded-[inherit] px-4 py-2.5 -outline-offset-2 sheet:gap-5 sheet:px-5"
            >
              <span className="min-w-0 flex-1 sheet:grid sheet:grid-cols-2 sheet:items-baseline sheet:gap-x-6">
                <span className={cn("block font-semibold first-letter:uppercase", isUrgent && "text-alert")}>
                  {fact}
                </span>{" "}
                <span className="block text-soft first-letter:uppercase max-sheet:text-small">{reason}</span>
              </span>
              <RowIcon />
            </GuardedLink>
          </li>
        ))}
      </RowList>
      {othersCount > 0 && (
        <ShowAllButton
          isOpen={showsAll}
          label={showsAll ? messages.nightWatch.showFewer : messages.nightWatch.showOthers(othersCount)}
          onToggle={() => setShowsAll(!showsAll)}
          className="mt-1 px-1 sheet:px-5"
        />
      )}
    </section>
  );
}
