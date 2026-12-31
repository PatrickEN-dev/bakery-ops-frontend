import { BreadLabel } from "@/components/bread-label";
import { Button } from "@/components/button";
import { usePanel } from "@/components/side-panel/use-panel";
import { cartLeftBehind, type CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { findById, type Catalog, type Product } from "@/domain/catalog";
import type { PlannedDough } from "@/domain/dough-plan";
import type { Plant } from "@/domain/plant";
import { totalUnits, type ProductionRun } from "@/domain/production-run";
import { describeDestination } from "@/i18n/describe-loss";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { CartReadings } from "./cart-readings";
import { describeCart } from "./describe-cart";
import { panelItems } from "./panel-items";

type CartFactsProps = {
  entry: CartOnTheFloor;
  carts: CartOnTheFloor[];
  product: Product;
  dough: PlannedDough | undefined;
  run: ProductionRun;
  catalog: Catalog;
  plant: Plant;
  onUndone: () => void;
};

export function CartFacts({ entry, carts, product, dough, run, catalog, plant, onUndone }: CartFactsProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const { oven: text, loss: lossText } = messages.shopFloor;
  const { triggerFor } = usePanel();
  const { cart, losses, remainingUnits, isLost } = entry;
  const { productionDate } = run;
  const lostUnits = cart.units - remainingUnits;
  const customerIds = [...new Set(cart.lines.map(({ customerId }) => customerId))];
  const facts = describeCart(localization, entry, { product, plant, dough, leftBehind: cartLeftBehind(entry, carts) });
  return (
    <>
      <CartReadings entry={entry} run={run} onUndone={onUndone} />
      {facts.length > 0 && (
        <ul className="mt-3 grid gap-1 text-pretty">
          {facts.map((line) => (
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
            <span className="max-w-2/3 wrap-break-word">{findById(catalog.customers, customerId).shortName}</span>
            <span className="font-medium">
              {format.units(totalUnits(cart.lines.filter((line) => line.customerId === customerId)))}
            </span>
          </li>
        ))}
        {lostUnits > 0 && (
          <li className="flex min-h-10 items-center justify-between gap-4 font-medium text-alert">
            <span className="max-w-2/3 wrap-break-word">{text.lostFromCart}</span>
            <span>{format.units(-lostUnits)}</span>
          </li>
        )}
      </ul>
      <BreadLabel
        cartNumber={cart.number}
        product={product}
        productionDate={productionDate}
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
