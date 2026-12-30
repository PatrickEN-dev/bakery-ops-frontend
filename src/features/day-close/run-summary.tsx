import Link from "next/link";
import type { Ref } from "react";
import { buttonStyles } from "@/components/button";
import { Panel } from "@/components/panel";
import type { Catalog } from "@/domain/catalog";
import { pickingYield, summarizeRunLosses, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type RunSummaryProps = {
  run: Extract<ProductionRun, { stage: "dispatched" }>;
  catalog: Catalog;
  headingRef: Ref<HTMLHeadingElement>;
};

export function RunSummary({ run, catalog, headingRef }: RunSummaryProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.dayClose;
  const { lostUnits, lossCents, lossRate } = summarizeRunLosses(run.produced, run.dispatched);
  const ratio = pickingYield(run.picked, run.produced, catalog);
  const figures = [
    [messages.losses.productionLoss, messages.unitCount(lostUnits, format.units(lostUnits))],
    [text.lostShare, format.percent(lossRate)],
    [messages.losses.value, format.price(lossCents)],
    ...(ratio === null ? [] : [[text.yield, format.percent(ratio)]]),
  ];
  return (
    <Panel aria-labelledby="day-closed" className="p-4 sheet:p-6">
      <h2
        id="day-closed"
        ref={headingRef}
        tabIndex={-1}
        className="text-figure font-semibold outline-none"
      >
        {text.closedTitle}
      </h2>
      <dl className="my-4 flex flex-wrap gap-x-8 gap-y-4 sheet:gap-x-12">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-soft">{label}</dt>
            <dd className="text-title font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {ratio !== null && (
        <p className="max-w-170 text-soft">{text.yieldExplanation(format.percent(ratio))}</p>
      )}
      <Link href={`/${language}/losses`} className={`${buttonStyles.primary} mt-5`}>
        {text.seeLosses}
      </Link>
      <p className="mt-4 text-note text-soft">{text.startAgain}</p>
    </Panel>
  );
}
