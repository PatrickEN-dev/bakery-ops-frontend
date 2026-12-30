import { useLocalization } from "@/i18n/localization-provider";

type UnitsTotalProps = { units: number; previousUnits?: number; note?: string };

export function UnitsTotal({ units, previousUnits = units, note }: UnitsTotalProps) {
  const { messages, format } = useLocalization();
  return (
    <div className="border-b border-line-soft pb-3">
      <p className="flex items-baseline gap-3">
        <span role="status" className="text-total font-semibold">
          {format.units(units)}
        </span>
        <span className="text-soft">
          {units === previousUnits ? messages.units(units) : messages.previously(format.units(previousUnits))}
        </span>
      </p>
      {note && <p className="text-soft">{note}</p>}
    </div>
  );
}
