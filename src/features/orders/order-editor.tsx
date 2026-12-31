import { Trash2, Undo2 } from "lucide-react";
import { Suspense, useRef, useState } from "react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { LateOrdersQuestion, useAsksAboutLateOrders } from "@/components/late-orders";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { ItemPicker } from "@/components/side-panel/item-picker";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { usePanel } from "@/components/side-panel/use-panel";
import { isRegular, type Catalog } from "@/domain/catalog";
import type { CatalogUse } from "@/domain/catalog-change";
import { problemOfCustomer } from "@/domain/catalog-problems";
import type { DataChange } from "@/domain/data-change";
import { MAX_UNITS, orderKey, type Order } from "@/domain/production-run";
import { purchasesCausedBy, type Forecast } from "@/domain/purchasing";
import { describeCausedPurchases } from "@/i18n/describe-purchase";
import { useLocalization } from "@/i18n/localization-provider";
import { isCustomerEdited, textsOf, withTexts } from "./customer-draft";
import { CustomerRoute } from "./customer-route";
import { CustomerSettings } from "./customer-settings";
import {
  describeOrders,
  originalQuantities,
  type DescribeUsualSale,
  type OrderGroup,
  type OrderLine,
} from "./order-groups";

type OrderEditorProps = {
  group: OrderGroup;
  forecast: Forecast & CatalogUse & { catalog: Catalog };
  describeUsualSale: DescribeUsualSale;
  onSaved: (change: SavedCatalogChange) => void;
};

export function OrderEditor({ group, forecast, describeUsualSale, onSaved }: OrderEditorProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.orders;
  const { changes, texts, seen, change, valueSeen } = usePanel();
  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const [showsProblem, setShowsProblem] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const { run, catalog } = forecast;
  const unitsOfOrder = (order: Order) => changes[orderKey(order)] ?? order.units;
  const withDraft = (order: Order): Order => ({ ...order, units: unitsOfOrder(order) });
  const draftOrders = group.lines.map(({ order }) => withDraft(order));
  const forecastAfter = { ...forecast, run: { ...run, orders: run.orders.map(withDraft) } };
  const isShown = ({ order }: OrderLine) => order.units > 0 || addedKeys.includes(orderKey(order));
  const linesToAdd = group.lines.filter((line) => !isShown(line));
  const customers = catalog.customers.filter(isRegular);
  const customer = group.grouping === "customer" ? customers.find(({ id }) => id === group.id) : undefined;
  const editedCustomer = customer && withTexts(customer, texts, customers);
  const isEditingCustomer = isCustomerEdited(texts);
  const isLate = useAsksAboutLateOrders(run) && Object.keys(changes).length > 0;

  function add({ order, step }: OrderLine) {
    setAddedKeys([...addedKeys, orderKey(order)]);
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
    const numbers = run.orders
      .filter((order) => orderKey(order) in changes)
      .map((order): DataChange => ({
        target: { kind: "orders", customerId: order.customerId, productId: order.productId },
        from: valueSeen(orderKey(order), order.units),
        to: unitsOfOrder(order),
      }));
    const change = await bakeryApi.changeCatalog({
      productionDate: run.productionDate,
      language,
      numbers,
      customer:
        customer && editedCustomer && isEditingCustomer
          ? { before: withTexts(customer, seen.texts, customers), after: editedCustomer }
          : undefined,
    });
    onSaved({
      text:
        numbers.length > 0 ? text.saved(group.name) : messages.customerForm.saved(editedCustomer?.name ?? group.name),
      change,
    });
  }

  return (
    <EditorPanel
      title={group.name}
      description={describeOrders(group, draftOrders, catalog.products, localization)}
      saveLabel={isEditingCustomer ? messages.customerForm.save : text.save}
      warning={describeCausedPurchases(localization, purchasesCausedBy(forecast, forecastAfter))}
      savedValues={Object.fromEntries(run.orders.map((order) => [orderKey(order), order.units]))}
      savedTexts={customer && textsOf(customer)}
      question={
        isLate
          ? (answers) => <LateOrdersQuestion run={run} save={save} onConfirm={answers.save} onGoBack={answers.goBack} />
          : undefined
      }
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <UnitsTotal
        quantities={draftOrders}
        previousQuantities={originalQuantities(group)}
        products={catalog.products}
        note={describeUsualSale(draftOrders)}
      />
      <ul className="grid gap-1.5">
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
      <ItemPicker
        ref={addButton}
        label={text.add[group.grouping]}
        items={linesToAdd}
        keyOf={({ order }) => orderKey(order)}
        onPick={add}
      />
      {customer && (
        <Suspense>
          <CustomerRoute customerId={customer.id} />
        </Suspense>
      )}
      {customer && editedCustomer && (
        <CustomerSettings
          saved={customer}
          edited={editedCustomer}
          problem={showsProblem ? problemOfCustomer(editedCustomer, customers) : null}
          use={forecast}
          onDeleted={onSaved}
        />
      )}
    </EditorPanel>
  );
}
