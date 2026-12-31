import { useSuspenseQuery } from "@tanstack/react-query";
import { nightFloorQuery } from "@/api/queries";
import { ItemRow } from "@/components/side-panel/item-row";
import { isTight, tightest } from "@/domain/night-capacity";
import { isPlantLocked } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { describeUse, UseState } from "./capacity-use";
import { panelItems } from "./panel-items";
import { useCapacity } from "./use-capacity";

export function CapacityCard() {
  const localization = useLocalization();
  const text = localization.messages.plantCare.capacity;
  const { run, uses } = useCapacity();
  const { data: floor } = useSuspenseQuery(nightFloorQuery);
  const fullest = tightest(uses);
  if (!fullest || isPlantLocked(run, floor)) return null;
  const describe = isTight(fullest) ? text.fullest : text.allFits;
  return (
    <div className="item-cards">
      <div>
        <ItemRow item={panelItems.capacity} action="see" className="py-3">
          <span className="block font-semibold">{text.title} </span>
          <span className="block text-soft">
            {describe(text.parts[fullest.resource], describeUse(localization, fullest))}
            {isTight(fullest) && ", "}
            <UseState use={fullest} />
          </span>
        </ItemRow>
      </div>
    </div>
  );
}
