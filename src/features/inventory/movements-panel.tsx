import { useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { findById, type Catalog } from "@/domain/catalog";
import { undoneMovementIds, type StockMovement } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { describeMovement } from "./describe-lot";

type Subject = "ingredients" | "purchases" | "products";

type MovementsPanelProps = { catalog: Catalog; movements: StockMovement[] };

export function MovementsPanel({ catalog, movements }: MovementsPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const [subject, setSubject] = useState<Subject>("ingredients");
  const undoneIds = undoneMovementIds(movements);
  const isOfSubject = (movement: StockMovement) => {
    if (subject === "purchases") return movement.kind === "purchase" && !undoneIds.has(movement.id);
    return "ingredientId" in movement === (subject === "ingredients");
  };

  const rows = movements.filter(isOfSubject).map((movement) => ({
    ...movement,
    description: describeMovement(localization, movement, catalog.suppliers),
    ...("ingredientId" in movement
      ? {
          name: findById(catalog.ingredients, movement.ingredientId).name,
          quantity: messages.kilograms(format.kilograms(movement.grams)),
        }
      : {
          name: findById(catalog.products, movement.productId).name,
          quantity: messages.unitCount(Math.abs(movement.units), format.units(movement.units)),
        }),
  }));

  return (
    <SidePanel title={text.movementsTitle} description={text.movementsNote}>
      <PanelBody>
        <SegmentedControl
          legend={text.movementsTitle}
          options={[
            { value: "ingredients", label: text.ingredients },
            { value: "purchases", label: messages.storeroom.movements.purchases },
            { value: "products", label: text.products },
          ]}
          value={subject}
          onChange={setSubject}
        />
        <ul className="item-cards mt-3 *:px-3.5">
          {rows.map(({ id, name, description, occurredAt, quantity, valueCents }) => (
            <li key={id} className="flex min-h-15 items-center justify-between gap-4 py-2">
              <span>
                {name}
                <span className="block text-note text-soft">
                  {description}, {format.moment(occurredAt)}
                </span>
              </span>
              <span className="text-right font-medium whitespace-nowrap">
                {quantity}
                <span className="block text-note font-normal text-soft">{format.price(valueCents)}</span>
              </span>
            </li>
          ))}
        </ul>
      </PanelBody>
    </SidePanel>
  );
}
