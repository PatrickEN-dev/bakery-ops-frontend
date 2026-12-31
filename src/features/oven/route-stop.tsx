import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/button";
import { ChoiceField } from "@/components/choice-field";
import type { Customer } from "@/domain/catalog";
import { useLocalization } from "@/i18n/localization-provider";

export type RouteStopProps = {
  customer: Customer;
  choices: readonly { value: string; label: string }[];
  chosen: string;
  isEdited: boolean;
  place?: { stop: number; earlier?: Customer; later?: Customer };
  onChoose: (routeId: string) => void;
  onSwap: (other: Customer, stop: number) => void;
};

export function RouteStop({ customer, choices, chosen, isEdited, place, onChoose, onSwap }: RouteStopProps) {
  const { messages } = useLocalization();
  const text = messages.orderPlanning.stops;
  const moves = place && [
    { label: text.earlier(customer.name), other: place.earlier, stop: place.stop - 1, Arrow: ArrowUp },
    { label: text.later(customer.name), other: place.later, stop: place.stop + 1, Arrow: ArrowDown },
  ];
  return (
    <div className="item-card grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-1 py-2.5 pr-1.5 pl-3">
      <ChoiceField
        label={messages.shopFloor.plant.customerRoute(customer.name)}
        options={choices}
        value={chosen}
        isEdited={isEdited}
        onChange={onChoose}
      />
      {moves && (
        <div className="text-center">
          <p className="text-note text-soft">{messages.shopFloor.routes.stop(place.stop)}</p>
          {moves.map(({ label, other, stop, Arrow }) => (
            <Button
              key={label}
              variant="icon"
              repeats
              aria-label={label}
              focusableWhenDisabled
              disabled={!other}
              onClick={() => other && onSwap(other, stop)}
              className="data-disabled:cursor-not-allowed data-disabled:opacity-35"
            >
              <Arrow aria-hidden="true" className="size-4.5" />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
