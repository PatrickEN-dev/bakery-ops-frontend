import { useLocalization } from "@/i18n/localization-provider";

export function UnitsTotal({ units, previousUnits = units }: { units: number; previousUnits?: number }) {
  const { messages, format } = useLocalization();
  return (
    <p className="flex items-baseline gap-3 border-b border-line-soft pb-3">
      <span role="status" className="text-total font-semibold">
        {format.units(units)}
      </span>
      <span className="text-soft">
        {units === previousUnits ? messages.units(units) : messages.previously(format.units(previousUnits))}
      </span>
    </p>
  );
}
