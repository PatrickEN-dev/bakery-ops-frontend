import { buttonStyles } from "@/components/button";
import { cn } from "@/components/cn";
import { Panel } from "@/components/panel";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import type { Catalog } from "@/domain/catalog";
import { pickingYield, summarizeRunLosses, unbakedUnits, type ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type RunSummaryProps = { run: Extract<ProductionRun, { stage: "dispatched" }>; catalog: Catalog };

export function RunSummary({ run, catalog }: RunSummaryProps) {
  const { language, messages, format } = useLocalization();
  const text = messages.production;
  const { lostUnits, lossCents, lossRate } = summarizeRunLosses(run.produced, run.dispatched);
  const ratio = pickingYield(run.picked, run.produced, catalog);
  const unbaked = unbakedUnits(run.orders, run.produced);
  const figures = [
    { label: text.lossValue, value: format.price(lossCents) },
    { label: text.lostUnits, value: `${format.units(lostUnits)} (${format.percent(lossRate)})` },
    ...(unbaked === 0 ? [] : [{ label: text.unbaked, value: format.units(unbaked) }]),
    ...(ratio === null ? [] : [{ label: text.yield, value: format.percent(ratio), note: text.yieldExplanation }]),
  ];
  return (
    <Panel className="max-w-180 p-4 sheet:p-6">
      <dl className={cn("grid gap-5 sheet:gap-8", unbaked === 0 ? "sheet:grid-cols-3" : "sheet:grid-cols-2")}>
        {figures.map(({ label, value, note }) => (
          <div key={label}>
            <dt className="text-soft">{label}</dt>
            <dd className="text-title font-semibold">{value}</dd>
            {note && <dd className="mt-1 text-note text-soft">{note}</dd>}
          </div>
        ))}
      </dl>
      {lostUnits > 0 && (
        <GuardedLink href={`/${language}/results?topic=losses`} className={`${buttonStyles.primary} mt-6`}>
          {text.seeLosses}
        </GuardedLink>
      )}
    </Panel>
  );
}
