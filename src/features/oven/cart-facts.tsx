import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { waitsForTheOven, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import type { Plant } from "@/domain/plant";
import { totalUnits, type ProductionRun } from "@/domain/production-run";
import { describeDestination } from "@/i18n/describe-loss";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { CartLabel } from "./cart-label";
import { CartReadings } from "./cart-readings";
import { describeCartPlan } from "./describe-cart";
import { panelItems } from "./panel-items";

type CartFactsProps = {
  entry: CartOnTheFloor;
  product: Product;
  run: ProductionRun;
  catalog: Catalog;
  plant: Plant;
  onUndone: () => void;
};

export function CartFacts({ entry, product, run, catalog, plant, onUndone }: CartFactsProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { oven: text, loss: lossText } = messages.shopFloor;
  const { triggerFor } = usePanel();
  const { cart, losses, remainingUnits, isLost } = entry;
  const lostUnits = cart.units - remainingUnits;
  const customerIds = [...new Set(cart.lines.map(({ customerId }) => customerId))];
  return (
    <>
      <CartReadings entry={entry} run={run} onUndone={onUndone} />
      {waitsForTheOven(entry) && (
        <ul className="mt-3 grid gap-1 text-pretty">
          {describeCartPlan(localization, entry, plant).map((line) => (
            <li key={line} className="first-letter:uppercase">
              {line}
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-4 font-semibold">{text.goesTo}</h3>
      <ul className="item-cards mt-2 *:px-3.5">
        {customerIds.map((customerId) => (
          <li key={customerId} className="flex min-h-10 items-center justify-between gap-4">
            {findById(catalog.customers, customerId).shortName}
            <span className="font-medium">
              {format.units(totalUnits(cart.lines.filter((line) => line.customerId === customerId)))}
            </span>
          </li>
        ))}
        {lostUnits > 0 && (
          <li className="flex min-h-10 items-center justify-between gap-4 font-medium text-alert">
            {text.lostFromCart}
            <span>{format.units(-lostUnits)}</span>
          </li>
        )}
      </ul>
      <CartLabel
        cartNumber={cart.number}
        product={product}
        productionDate={run.productionDate}
        ingredients={catalog.ingredients}
        plant={plant}
        canPrint={run.stage !== "open" && !isLost}
      />
      {losses.map((loss) => (
        <p key={loss.id} className="mt-3 font-medium">
          {lossText.row(describeQuantities(localization, [loss], catalog.products), lossText.causes[loss.cause])}
          <span className="block font-normal text-soft">{describeDestination(localization, loss)}</span>
        </p>
      ))}
      {run.stage === "picked" && !isLost && (
        <Button variant="secondary" {...triggerFor(panelItems.lossOfCart(cart.number))} className="mt-4 w-full">
          {text.loseBread}
        </Button>
      )}
    </>
  );
}
