import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { isAbovePossible, isAccepted, isNightWorking, type Reading } from "@/domain/night-floor";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

type CartReadingsProps = { entry: CartOnTheFloor; run: ProductionRun; onUndone: () => void };

export function CartReadings({ entry: { cart, status, readings }, run, onUndone }: CartReadingsProps) {
  const { messages, format } = useLocalization();
  const { oven: text, ovenNight } = messages.shopFloor;
  const undo = useMutation({
    mutationFn: () =>
      bakeryApi.undoReading({
        productionDate: run.productionDate,
        cartNumber: cart.number,
        readings: readings.length,
      }),
    onSuccess: onUndone,
  });
  const last = readings.at(-1);

  function describe(reading: Reading): string {
    const celsius = format.celsius(reading.celsius);
    if (reading === status.heldAt) return text.held(celsius);
    if (isAbovePossible(reading)) return ovenNight.abovePossible(celsius);
    if (!isAccepted(reading)) return ovenNight.refusedReadings[reading.step](celsius);
    return text.units(reading.step === "packed" ? text.states.done : text.steps[reading.step].title, celsius);
  }

  if (readings.length === 0) return null;
  return (
    <ul className="item-cards mt-4 *:px-3.5">
      {readings.map((reading, index) => (
        <li
          key={index}
          className={cn(
            "flex min-h-12 flex-wrap items-center gap-x-3",
            reading === status.heldAt && "font-semibold text-alert",
          )}
        >
          <span className="font-semibold whitespace-nowrap">{format.timeOf(reading.at)} </span>
          <span className="min-w-0 flex-1 first-letter:uppercase">{describe(reading)}</span>
          {reading === last && isNightWorking(run) && (
            <Button variant="quiet" focusableWhenDisabled disabled={undo.isPending} onClick={() => undo.mutate()}>
              <Undo2 aria-hidden="true" className="size-4" />
              {messages.undo}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
