import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/button";
import { ItemPicker } from "@/components/side-panel/item-picker";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, isBread, type Product } from "@/domain/catalog";
import { MAX_UNITS, unitsOf, type ProductQuantity } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type SpecialOrderItemsProps = {
  items: ProductQuantity[];
  savedItems: ProductQuantity[];
  products: Product[];
  isNew: boolean;
  problem?: string;
  onProductsChange: (productIds: string[]) => void;
};

export function SpecialOrderItems({
  items,
  savedItems,
  products,
  isNew,
  problem,
  onProductsChange,
}: SpecialOrderItemsProps) {
  const { messages, format } = useLocalization();
  const { change } = usePanel();
  const [addedId, setAddedId] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const shownIds = items.map(({ productId }) => productId);
  const productsToAdd = products
    .filter(({ id }) => !shownIds.includes(id))
    .toSorted((a, b) => Number(isBread(a)) - Number(isBread(b)));

  function add({ id, orderStep }: Product) {
    const savedUnits = unitsOf(savedItems, id);
    onProductsChange([...shownIds, id]);
    setAddedId(id);
    change(id, savedUnits || orderStep, savedUnits);
  }

  function remove(productId: string) {
    onProductsChange(shownIds.filter((id) => id !== productId));
    change(productId, 0, unitsOf(savedItems, productId));
    addButton.current?.focus();
  }

  return (
    <>
      <ul className="grid gap-1.5">
        {items.map(({ productId, units }) => {
          const { name, orderStep } = findById(products, productId);
          const savedUnits = unitsOf(savedItems, productId);
          const isEdited = !isNew && units !== savedUnits;
          return (
            <QuantityRow
              key={productId}
              name={name}
              label={messages.specialOrders.quantityLabel(name)}
              value={units}
              step={orderStep}
              maximum={MAX_UNITS}
              isEdited={isEdited}
              note={isEdited ? messages.previously(format.units(savedUnits)) : undefined}
              startsFocused={productId === addedId}
              onChange={(typed, isRefused) => change(productId, typed, savedUnits, isRefused)}
              action={
                <Button variant="icon" aria-label={messages.orders.remove(name)} onClick={() => remove(productId)}>
                  <Trash2 aria-hidden="true" className="size-4.5 stroke-[1.75]" />
                </Button>
              }
            />
          );
        })}
      </ul>
      <ItemPicker
        ref={addButton}
        label={messages.orders.add.customer}
        items={productsToAdd}
        keyOf={({ id }) => id}
        problem={problem}
        onPick={add}
      />
    </>
  );
}
