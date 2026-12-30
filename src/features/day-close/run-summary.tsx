import Link from "next/link";
import type { Ref } from "react";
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
  return (
    <section
      aria-labelledby="day-closed"
      className="mt-4 max-w-176 bg-yolk px-4 py-6 sheet:px-8"
    >
      <h2 id="day-closed" ref={headingRef} tabIndex={-1} className="text-section font-bold">
        {text.closedTitle}
      </h2>
      <p className="mt-1 max-w-140">
        {text.closedSummary(messages.unitCount(lostUnits, format.units(lostUnits)), format.percent(lossRate), format.price(lossCents))}
      </p>
      {ratio !== null && <p className="mt-1 max-w-140">{text.yieldExplanation(format.percent(ratio))}</p>}
      <Link href={`/${language}/losses`} className="mt-4 inline-block underline hover:decoration-2">
        {text.seeLosses}
      </Link>
      <p className="mt-4 max-w-140 text-ink-on-yolk">{text.startAgain}</p>
    </section>
  );
}
