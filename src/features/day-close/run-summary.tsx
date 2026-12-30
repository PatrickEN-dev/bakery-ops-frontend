import Link from "next/link";
import type { Catalog } from "@/domain/catalog";
import { lossRate } from "@/domain/losses";
import { pickingYield, runLosses, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type RunSummaryProps = { run: Extract<ProductionRun, { stage: "dispatched" }>; catalog: Catalog };

export function RunSummary({ run, catalog }: RunSummaryProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.dayClose;
  const losses = runLosses(run.produced, run.dispatched);
  const lostUnits = losses.reduce((total, { units }) => total + units, 0);
  const lossCents = losses.reduce((total, loss) => total + loss.lossCents, 0);
  const producedUnits = run.produced.reduce((total, { units }) => total + units, 0);
  const rate = lossRate(lostUnits, producedUnits) ?? 0;
  const ratio = pickingYield(run.picked, run.produced, catalog) ?? 0;
  return (
    <section
      aria-labelledby="day-closed"
      className="mt-4 max-w-176 bg-yolk px-4 py-6 sheet:px-8"
    >
      <h2 id="day-closed" className="text-section font-bold">
        {text.closedTitle}
      </h2>
      <p className="mt-1 max-w-140">
        {text.closedSummary(format.units(lostUnits), format.percent(rate), format.price(lossCents))}
      </p>
      <p className="mt-1 max-w-140">{text.yieldExplanation(format.percent(ratio))}</p>
      <Link href={`/${language}/losses`} className="mt-4 inline-block underline hover:decoration-2">
        {text.seeLosses}
      </Link>
      <p className="mt-4 max-w-140 text-ink-on-yolk">{text.startAgain}</p>
    </section>
  );
}
