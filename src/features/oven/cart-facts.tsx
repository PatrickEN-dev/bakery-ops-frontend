import { useMutation } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { bakeryApi } from "@/api/client";
import { Button } from "@/components/button";
import { cn } from "@/components/cn";
import { usePanel } from "@/components/side-panel/use-panel";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import type { BreadLoss, Reading } from "@/domain/night-floor";
import { lotOf } from "@/domain/oven-program";
import { allergensOf, bestBefore, type Plant } from "@/domain/plant";
import { totalUnits, type ProductionRun } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { isNightWorking, type CartOnTheFloor } from "./carts-on-the-floor";
import { panelItems } from "./panel-items";

type CartFactsProps = {
  entry: CartOnTheFloor;
  product: Product;
  run: ProductionRun;
  catalog: Catalog;
  plant: Plant;
  losses: BreadLoss[];
  onUndone: () => void;
};

export function CartFacts({ entry, product, run, catalog, plant, losses, onUndone }: CartFactsProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.shopFloor.oven;
  const { triggerFor } = usePanel();
  const { cart, status } = entry;
  const customerIds = [...new Set(cart.lines.map(({ customerId }) => customerId))];
  const isWaitingForTheOven = !status.done.some(({ step }) => step === "baked");
  const ownLosses = losses.filter(({ cartNumber }) => cartNumber === cart.number);
  return (
    <>
      <Readings entry={entry} run={run} onUndone={onUndone} />
      {isWaitingForTheOven && (
        <ul className="mt-3 grid gap-1 text-pretty *:first-letter:uppercase">
          {cart.baking.restsInTheCold && <li>{text.outOfTheCold(format.time(cart.outOfTheColdAt))}</li>}
          <li>
            {text.intoTheOven(
              format.time(cart.inAt),
              text.program(format.celsius(cart.baking.celsius), cart.baking.minutes),
            )}
          </li>
        </ul>
      )}
      <h3 className="mt-4 font-semibold">{text.goesTo}</h3>
      <ul>
        {customerIds.map((customerId) => (
          <li key={customerId} className="flex min-h-8 items-center justify-between gap-4">
            {findById(catalog.customers, customerId).shortName}
            <span className="font-medium">
              {format.units(totalUnits(cart.lines.filter((line) => line.customerId === customerId)))}
            </span>
          </li>
        ))}
      </ul>
      <CartLabel cartNumber={cart.number} product={product} run={run} catalog={catalog} plant={plant} />
      {ownLosses.map((loss) => (
        <p key={loss.id} className="mt-3 font-medium">
          {messages.shopFloor.loss.row(
            describeQuantities(localization, [loss], catalog.products),
            messages.shopFloor.loss.causes[loss.cause],
          )}
        </p>
      ))}
      {run.stage === "picked" && (
        <Button variant="secondary" {...triggerFor(panelItems.lossOfCart(cart.number))} className="mt-4 w-full">
          {text.loseBread}
        </Button>
      )}
    </>
  );
}

type ReadingsProps = { entry: CartOnTheFloor; run: ProductionRun; onUndone: () => void };

function Readings({ entry: { cart, status, readings }, run, onUndone }: ReadingsProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.oven;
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
  const describe = ({ step, celsius }: Reading) =>
    text.units(step === "packed" ? text.states.done : text.steps[step].title, format.celsius(celsius));
  const shown = status.heldAt ? [...status.done, status.heldAt] : status.done;
  if (shown.length === 0) return null;
  return (
    <ul className="divide-y divide-line-soft border-b border-line-soft">
      {shown.map((reading) => (
        <li
          key={reading.step}
          className={cn(
            "flex min-h-12 items-center justify-between gap-4",
            reading === status.heldAt && "font-semibold text-alert",
          )}
        >
          <p className="first-letter:uppercase">
            {reading === status.heldAt ? text.held(format.celsius(reading.celsius)) : describe(reading)}
          </p>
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

type CartLabelProps = { cartNumber: number; product: Product; run: ProductionRun; catalog: Catalog; plant: Plant };

function CartLabel({ cartNumber, product, run: { productionDate }, catalog, plant }: CartLabelProps) {
  const { messages, format } = useLocalization();
  const text = messages.shopFloor.oven;
  const { contains, unknownIngredientIds } = allergensOf(plant, product);
  const unknown = unknownIngredientIds.map((id) => findById(catalog.ingredients, id).name);
  return (
    <>
      <h3 className="mt-4 font-semibold">{text.label}</h3>
      <ul className="mt-1.5 grid gap-0.5 rounded-control border border-line px-3 py-2">
        <li className="font-semibold">{text.lot(lotOf(productionDate, cartNumber))}</li>
        <li>{text.madeOn(format.dayAndMonth(productionDate))}</li>
        <li>{text.bestBefore(format.dayAndMonth(bestBefore(plant, product, productionDate)))}</li>
        {contains.length > 0 && <li>{text.contains(format.list(contains.map((id) => text.allergens[id])))}</li>}
        {unknown.length > 0 && <li>{text.checkAllergens(format.list(unknown))}</li>}
        {contains.length === 0 && unknown.length === 0 && <li>{text.containsNone}</li>}
      </ul>
    </>
  );
}
