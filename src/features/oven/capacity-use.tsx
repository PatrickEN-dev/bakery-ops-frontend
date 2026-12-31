import { cn } from "@/components/cn";
import { isBeyond, isTight, type ResourceUse } from "@/domain/night-capacity";
import type { Localization } from "@/i18n/localization";
import { useLocalization } from "@/i18n/localization-provider";

export function describeUse({ messages, format }: Localization, use: ResourceUse): string {
  const amount = use.isTime ? format.duration : format.units;
  return messages.plantCare.capacity.uses[use.resource](amount(use.needed), amount(use.available));
}

export function UseState({ use }: { use: ResourceUse }) {
  const text = useLocalization().messages.plantCare.capacity;
  if (!isTight(use)) return null;
  return (
    <span className={cn("font-semibold", isBeyond(use) ? "text-alert" : "text-ink")}>
      {isBeyond(use) ? text.beyond : text.tight}
    </span>
  );
}
