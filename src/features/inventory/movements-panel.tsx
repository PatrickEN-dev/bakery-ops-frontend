import { useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { PanelBody, SidePanel } from "@/components/side-panel/side-panel";
import { findById, type Catalog } from "@/domain/catalog";
import type { StockMovement } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";
import { describeMovementKind } from "./describe-lot";

type MovementsPanelProps = { catalog: Catalog; movements: StockMovement[] };

export function MovementsPanel({ catalog, movements }: MovementsPanelProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.inventory;
  const [subject, setSubject] = useState<"ingredients" | "products">("ingredients");

  const rows = movements
    .filter((movement) => ("ingredientId" in movement ? "ingredients" : "products") === subject)
    .map((movement) => ({
      ...movement,
      description: describeMovementKind(localization, movement),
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
            { value: "products", label: text.products },
          ]}
          value={subject}
          onChange={setSubject}
        />
        <ul className="mt-2 divide-y divide-line-soft">
          {rows.map(({ id, name, description, occurredAt, quantity, valueCents }) => (
            <li key={id} className="flex min-h-15 items-center justify-between gap-4">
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
