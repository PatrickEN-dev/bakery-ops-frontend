import { useSuspenseQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { bakeryApi } from "@/api/client";
import { nightFloorQuery, plantQuery, productionRunQuery } from "@/api/queries";
import { ItemRow } from "@/components/side-panel/item-row";
import { UndoNotice } from "@/components/undo-notice";
import { isPlantLocked } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";
import { isSamePlant, keepPlantChange, useLastPlantChange } from "./plant-change";

export function PlantCard() {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.plant;
  const [{ data: plant }, { data: run }, { data: floor }] = useSuspenseQueries({
    queries: [plantQuery, productionRunQuery, nightFloorQuery],
  });
  const change = useLastPlantChange();
  const isLocked = isPlantLocked(run, floor);
  const canUndo = change !== null && !isLocked && isSamePlant(change.after, plant);

  useEffect(() => () => keepPlantChange(null), []);

  async function undo() {
    if (change) await bakeryApi.savePlant({ before: change.after, after: change.before });
  }

  return (
    <div>
      <div className="has-[p]:mb-3">
        <UndoNotice text={canUndo ? text.saved : null} onUndo={undo} onUndone={() => keepPlantChange(null)} />
      </div>
      <div className="item-cards lands">
        <div>
          <ItemRow item={panelItems.plant} action={isLocked ? "see" : "change"} className="py-3">
            <span className="block font-semibold">{text.open} </span>
            <span className="block text-soft">
              {text.summary(plant.ovens, format.time(plant.ovenFrom), format.time(plant.ovenUntil))}
            </span>
          </ItemRow>
        </div>
      </div>
    </div>
  );
}
