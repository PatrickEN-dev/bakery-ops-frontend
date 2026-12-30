import { useLocalization } from "@/i18n/localization-provider";

export function OrderTotal({ units, originalUnits }: { units: number; originalUnits: number }) {
  const { messages, format } = useLocalization();
  return (
    <p className="flex items-baseline gap-3 border-b border-line-soft pb-3">
      <span role="status" className="text-total font-semibold">
        {format.units(units)}
      </span>
      <span className="text-soft">
        {units === originalUnits ? messages.units(units) : messages.previously(format.units(originalUnits))}
      </span>
    </p>
  );
}
