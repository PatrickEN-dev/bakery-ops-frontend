import { Suspense } from "react";
import { useForecast } from "@/api/use-forecast";
import { cn } from "@/components/cn";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { bakeNights } from "@/domain/bake-nights";
import { isBeyond, isTight, nightsThatDoNotFit, type ResourceUse } from "@/domain/night-capacity";
import { useLocalization } from "@/i18n/localization-provider";
import { describeUse, UseState } from "./capacity-use";
import { useCapacity } from "./use-capacity";

export function CapacityPanel() {
  const { messages, format } = useLocalization();
  const text = messages.plantCare.capacity;
  const { uses, pieces } = useCapacity();
  if (uses.length === 0) return null;
  return (
    <SidePanel title={text.title} description={text.description}>
      <PanelBody isReadOnly>
        <ul aria-label={text.title} className="item-cards">
          {uses.map((use) => (
            <Part
              key={use.resource}
              use={use}
              detail={use.resource === "oven" ? text.piecesPerHour(format.units(pieces)) : undefined}
            />
          ))}
        </ul>
        <Suspense>
          <NextNights />
        </Suspense>
      </PanelBody>
    </SidePanel>
  );
}

function Part({ use, detail }: { use: ResourceUse; detail?: string }) {
  const localization = useLocalization();
  const text = localization.messages.plantCare.capacity;
  const color = isTight(use) ? "bg-chart-gold" : "bg-accent";
  return (
    <li className="px-3.5 py-3">
      <p className="flex items-baseline justify-between gap-4">
        <span className="max-w-2/3 font-medium wrap-break-word">{text.parts[use.resource]}</span>
        <span className="text-right">{describeUse(localization, use)}</span>
      </p>
      <span
        aria-hidden="true"
        className="mt-2 flex h-2 overflow-hidden rounded-mark bg-side forced-color-adjust-none forced-colors:bg-[GrayText]"
      >
        <span
          className={cn("draws-along forced-colors:bg-[CanvasText]", isBeyond(use) ? "bg-alert" : color)}
          style={{ width: `${Math.min(1, use.share) * 100}%` }}
        />
      </span>
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-note text-soft empty:hidden">
        <UseState use={use} />
        {detail}
      </p>
    </li>
  );
}

function NextNights() {
  const { messages, format } = useLocalization();
  const text = messages.plantCare.capacity;
  const forecast = useForecast();
  const later = bakeNights(forecast).filter(({ productionDate }) => productionDate !== forecast.run.productionDate);
  const nights = nightsThatDoNotFit(later, forecast.catalog.products, forecast.plant);
  if (nights.length === 0) return null;
  return (
    <section className="mt-6">
      <h3 className="mb-2 font-semibold">{text.nextNights}</h3>
      <ul className="item-cards *:px-3.5 *:py-2.5">
        {nights.map(({ productionDate, missingCarts, missingMinutes }) => {
          const missing = [
            missingCarts > 0 && text.moreCarts(missingCarts),
            missingMinutes > 0 && text.moreOven(format.duration(missingMinutes)),
          ];
          return (
            <li key={productionDate}>
              <p className="font-medium">{messages.nextNights.nightOf(format.fullDate(productionDate))}</p>
              <p className="text-soft">{text.needs(format.list(missing.filter((one) => one !== false)))}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
