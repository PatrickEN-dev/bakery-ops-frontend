import { Plus, Trash2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import type { UndoableChange } from "@/components/undo-notice";
import { MAX_UNITS, orderKey, type Order } from "@/domain/production-run";
import { ingredientNeeds, purchasesCausedBy, type Forecast, type IngredientNeed } from "@/domain/purchasing";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import type { OrderGroup, OrderLine } from "./order-groups";
import { OrderTotal } from "./order-total";

type OrderEditorProps = {
  group: OrderGroup;
  forecast: Forecast;
  needs: IngredientNeed[];
  onSaved: (change: UndoableChange) => void;
};

export function OrderEditor({ group, forecast, needs, onSaved }: OrderEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.nextBake;
  const { changes, change } = usePanel();
  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const { run } = forecast;
  const unitsOfOrder = (order: Order) => changes[orderKey(order)] ?? order.units;
  const changedOrders = run.orders.filter((order) => orderKey(order) in changes);
  const needsAfter = ingredientNeeds({
    ...forecast,
    run: { ...run, orders: run.orders.map((order) => ({ ...order, units: unitsOfOrder(order) })) },
  });
  const isShown = ({ order }: OrderLine) => order.units > 0 || addedKeys.includes(orderKey(order));
  const linesToAdd = group.lines.filter((line) => !isShown(line));

  function add({ order, step }: OrderLine) {
    setAddedKeys([...addedKeys, orderKey(order)]);
    setIsAdding(false);
    change(orderKey(order), step, order.units);
  }

  function remove({ order }: OrderLine) {
    const key = orderKey(order);
    change(key, 0, order.units);
    if (order.units > 0) {
      setRemovedKeys([...removedKeys, key]);
      return;
    }
    setAddedKeys(addedKeys.filter((addedKey) => addedKey !== key));
    addButton.current?.focus();
  }

  function bringBack({ order }: OrderLine) {
    const key = orderKey(order);
    setRemovedKeys(removedKeys.filter((removedKey) => removedKey !== key));
    change(key, order.units, order.units);
  }

  async function save() {
    const { productionDate } = run;
    const previous = changedOrders.map(({ customerId, productId, units }) => ({ customerId, productId, units }));
    const quantities = changedOrders.map((order) => ({
      customerId: order.customerId,
      productId: order.productId,
      units: unitsOfOrder(order),
    }));
    await bakeryApi.setOrderQuantities({ productionDate, quantities });
    onSaved({
      text: text.saved(group.name),
      undo: () => bakeryApi.setOrderQuantities({ productionDate, quantities: previous }),
    });
  }

  return (
    <EditorPanel
      title={group.name}
      description={group.detail}
      saveLabel={text.save}
      warning={describeCausedPurchases(localization, purchasesCausedBy(needs, needsAfter))}
      onSave={save}
    >
      <OrderTotal
        units={group.lines.reduce((total, { order }) => total + unitsOfOrder(order), 0)}
        originalUnits={group.originalUnits}
      />
      <ul>
        {group.lines.filter(isShown).map((line) => {
          const { order, name, label, step } = line;
          const key = orderKey(order);
          const units = unitsOfOrder(order);
          const isRemoved = removedKeys.includes(key);
          return (
            <QuantityRow
              key={key}
              name={name}
              label={label}
              value={units}
              step={step}
              maximum={MAX_UNITS}
              isEdited={units !== order.originalUnits}
              note={units === order.originalUnits ? undefined : messages.previously(format.units(order.originalUnits))}
              replacement={isRemoved ? text.removed(name) : undefined}
              startsFocused={addedKeys.includes(key)}
              onChange={(typed) => change(key, typed, order.units)}
              action={
                <Button
                  variant={isRemoved ? "quiet" : "icon"}
                  aria-label={isRemoved ? text.bringBack(name) : text.remove(name)}
                  onClick={() => (isRemoved ? bringBack(line) : remove(line))}
                >
                  {isRemoved ? (
                    <>
                      <Undo2 aria-hidden="true" className="size-4" />
                      {messages.undo}
                    </>
                  ) : (
                    <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
                  )}
                </Button>
              }
            />
          );
        })}
      </ul>
      {linesToAdd.length > 0 && (
        <Button ref={addButton} variant="quiet" aria-expanded={isAdding} onClick={() => setIsAdding(!isAdding)}>
          <Plus aria-hidden="true" className="size-4.5" />
          {text.add[group.grouping]}
        </Button>
      )}
      {isAdding && (
        <ul aria-label={text.add[group.grouping]} className="flex flex-wrap gap-2 pt-1">
          {linesToAdd.map((line) => (
            <li key={orderKey(line.order)}>
              <Button variant="secondary" onClick={() => add(line)}>
                {line.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </EditorPanel>
  );
}
