import { Plus, Trash2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { usePanel } from "@/components/side-panel/use-panel";
import type { SavedChange } from "@/components/saved-change-notice";
import type { DataChange } from "@/domain/data-change";
import { MAX_UNITS, orderKey, totalUnits, type Order } from "@/domain/production-run";
import { purchasesCausedBy, type Forecast } from "@/domain/purchasing";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { describeOrders, type DescribeUsualSale, type OrderGroup, type OrderLine } from "./order-groups";

type OrderEditorProps = {
  group: OrderGroup;
  forecast: Forecast;
  describeUsualSale: DescribeUsualSale;
  onSaved: (change: SavedChange) => void;
};

export function OrderEditor({ group, forecast, describeUsualSale, onSaved }: OrderEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.orders;
  const { changes, change, valueSeen } = usePanel();
  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const { run, catalog } = forecast;
  const unitsOfOrder = (order: Order) => changes[orderKey(order)] ?? order.units;
  const withDraft = (order: Order): Order => ({ ...order, units: unitsOfOrder(order) });
  const draftOrders = group.lines.map(({ order }) => withDraft(order));
  const forecastAfter = { ...forecast, run: { ...run, orders: run.orders.map(withDraft) } };
  const isShown = ({ order }: OrderLine) => order.units > 0 || addedKeys.includes(orderKey(order));
  const linesToAdd = group.lines.filter((line) => !isShown(line));

  function add({ order, step }: OrderLine) {
    setAddedKeys([...addedKeys, orderKey(order)]);
    setIsAdding(false);
    change(orderKey(order), order.originalUnits || step, order.units);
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
    const orderChanges = run.orders
      .filter((order) => orderKey(order) in changes)
      .map((order): DataChange => ({
        target: { kind: "orders", customerId: order.customerId, productId: order.productId },
        from: valueSeen(orderKey(order), order.units),
        to: unitsOfOrder(order),
      }));
    await bakeryApi.applyChanges({ productionDate: run.productionDate, changes: orderChanges });
    onSaved({ text: text.saved(group.name), changes: orderChanges });
  }

  return (
    <EditorPanel
      title={group.name}
      description={describeOrders(group, draftOrders, catalog.products, localization)}
      saveLabel={text.save}
      warning={describeCausedPurchases(localization, purchasesCausedBy(forecast, forecastAfter))}
      savedValues={Object.fromEntries(run.orders.map((order) => [orderKey(order), order.units]))}
      onSave={save}
    >
      <UnitsTotal
        units={totalUnits(draftOrders)}
        previousUnits={group.originalUnits}
        note={describeUsualSale(draftOrders)}
      />
      <ul>
        {group.lines.filter(isShown).map((line) => {
          const { order, name, label, step } = line;
          const key = orderKey(order);
          const units = unitsOfOrder(order);
          const isRemoved = removedKeys.includes(key);
          const isEdited = units !== order.originalUnits;
          const original = isEdited ? messages.previously(format.units(order.originalUnits)) : undefined;
          return (
            <QuantityRow
              key={key}
              name={name}
              label={label}
              value={units}
              step={step}
              maximum={MAX_UNITS}
              isEdited={isEdited}
              note={[original, describeUsualSale([order])].filter(Boolean).join(", ")}
              replacement={isRemoved ? text.removed(name) : undefined}
              startsFocused={addedKeys.includes(key)}
              onChange={(typed, isRefused) => change(key, typed, order.units, isRefused)}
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
