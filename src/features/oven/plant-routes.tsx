import { ChoiceField } from "@/components/choice-field";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Customer } from "@/domain/catalog";
import { PICKUP, routeOf, type Plant } from "@/domain/plant";
import { useLocalization } from "@/i18n/localization-provider";
import { plantFields } from "./plant-draft";
import { PlantTime } from "./plant-time";

type PlantRoutesProps = { saved: Plant; draft: Plant; customers: Customer[] };

export function PlantRoutes({ saved, draft, customers }: PlantRoutesProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.plant;
  const { changeText } = usePanel();
  const choices = [
    ...draft.routes.map(({ id, leavesAt }, index) => ({
      value: id,
      label: text.routeChoice(index + 1, format.time(leavesAt)),
    })),
    { value: PICKUP, label: text.pickup },
  ];
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        {saved.routes.map(({ id, leavesAt }, index) => (
          <PlantTime key={id} field={plantFields.leavesAt(id)} label={text.routeTime(index + 1)} saved={leavesAt} />
        ))}
      </div>
      {customers.map(({ id, name }) => {
        const chosen = routeOf(draft, id).id;
        const savedRoute = routeOf(saved, id).id;
        return (
          <ChoiceField
            key={id}
            label={text.customerRoute(name)}
            options={choices}
            value={chosen}
            isEdited={chosen !== savedRoute}
            onChange={(routeId) => changeText(plantFields.routeOf(id), routeId, savedRoute)}
          />
        );
      })}
    </div>
  );
}
