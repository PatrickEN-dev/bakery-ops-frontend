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

export function CartReadings({ entry, run, onUndone }: CartReadingsProps) {
  const { messages, format } = useLocalization();
  const { oven: text, ovenNight } = messages.shopFloor;
  const { cart, status, readings, leftColdAt } = entry;
  const { productionDate } = run;
  const cartNumber = cart.number;
  const beforeTheOven = readings.filter(({ step }) => step === "dough");
  const fromTheOven = readings.filter(({ step }) => step !== "dough");
  const endsLeavingTheCold = leftColdAt !== null && fromTheOven.length === 0;
  const undo = useMutation({
    mutationFn: () =>
      endsLeavingTheCold
        ? bakeryApi.recordLeftCold({ productionDate, cartNumber, hasLeft: false })
        : bakeryApi.undoReading({ productionDate, cartNumber, readings: readings.length }),
    onSuccess: onUndone,
  });

  function describe(reading: Reading): string {
    const celsius = format.celsius(reading.celsius);
    if (reading === status.heldAt) return text.held(celsius);
    if (isAbovePossible(reading)) return ovenNight.abovePossible(celsius);
    if (!isAccepted(reading)) return ovenNight.refusedReadings[reading.step](celsius);
    return text.units(reading.step === "packed" ? text.states.done : text.steps[reading.step].title, celsius);
  }

  const written = (reading: Reading) => ({
    time: format.timeOf(reading.at),
    text: describe(reading),
    isHeld: reading === status.heldAt,
  });
  const events = [
    ...beforeTheOven.map(written),
    ...(leftColdAt === null
      ? []
      : [{ time: format.time(leftColdAt), text: messages.ovenFloor.cold.left, isHeld: false }]),
    ...fromTheOven.map(written),
  ];

  if (events.length === 0) return null;
  return (
    <ul className="item-cards mt-4 *:px-3.5">
      {events.map(({ time, text: told, isHeld }, index) => (
        <li
          key={index}
          className={cn("flex min-h-12 flex-wrap items-center gap-x-3", isHeld && "font-semibold text-alert")}
        >
          <span className="font-semibold whitespace-nowrap">{time} </span>
          <span className="min-w-0 flex-1 first-letter:uppercase">{told}</span>
          {index === events.length - 1 && isNightWorking(run) && (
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
