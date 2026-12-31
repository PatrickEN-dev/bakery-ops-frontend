import { Plus } from "lucide-react";
import { useId, useState, type Ref } from "react";
import { Button } from "../button";

type ItemPickerProps<Item> = {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  items: readonly Item[];
  keyOf: (item: Item) => string;
  problem?: string;
  newItem?: { label: string; onAdd: () => void };
  onPick: (item: Item) => void;
};

const bringPickerIntoView = (list: HTMLElement | null) => list?.parentElement?.scrollIntoView({ block: "nearest" });

export function ItemPicker<Item extends { name: string }>({
  ref,
  label,
  items,
  keyOf,
  problem,
  newItem,
  onPick,
}: ItemPickerProps<Item>) {
  const problemId = useId();
  const [isOpen, setIsOpen] = useState(false);
  if (items.length === 0 && !newItem) return null;
  return (
    <div className="scroll-mt-2">
      <Button
        ref={ref}
        variant="quiet"
        aria-expanded={isOpen}
        aria-describedby={problem ? problemId : undefined}
        data-refused={problem ? "" : undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Plus aria-hidden="true" className="size-4.5" />
        {label}
      </Button>
      {problem && (
        <p id={problemId} role="alert" className="pt-1 pb-2 font-medium text-alert">
          {problem}
        </p>
      )}
      {isOpen && (
        <ul ref={bringPickerIntoView} aria-label={label} className="flex flex-wrap gap-2 pt-1 pb-3">
          {items.map((item) => (
            <li key={keyOf(item)}>
              <Button
                variant="secondary"
                onClick={() => {
                  setIsOpen(false);
                  onPick(item);
                }}
              >
                {item.name}
              </Button>
            </li>
          ))}
          {newItem && (
            <li>
              <Button
                variant="secondary"
                className="gap-1.5"
                onClick={() => {
                  setIsOpen(false);
                  newItem.onAdd();
                }}
              >
                <Plus aria-hidden="true" className="size-4.5" />
                {newItem.label}
              </Button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
