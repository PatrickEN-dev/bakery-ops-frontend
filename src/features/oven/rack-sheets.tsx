import { PaperButton } from "@/components/paper-button";
import type { IsoDate } from "@/domain/calendar";
import type { CartOnTheFloor } from "@/domain/carts-on-the-floor";
import { findById, type Product } from "@/domain/catalog";
import { lotOf } from "@/domain/oven-program";
import type { Plant } from "@/domain/plant";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { describeCartDestination, describeHours } from "./describe-cart";

type RackSheetsProps = { carts: CartOnTheFloor[]; products: Product[]; plant: Plant; productionDate: IsoDate };

export function RackSheets({ carts, products, plant, productionDate }: RackSheetsProps) {
  const localization = useLocalization();
  const { ovenFloor, shopFloor } = localization.messages;
  const text = ovenFloor.sheet;
  return (
    <PaperButton label={text.print}>
      <ul aria-label={text.list} className="paper-sheet hidden print:block">
        {carts
          .filter(({ isLost }) => !isLost)
          .map(({ cart, plan, remainingUnits }) => {
            const product = findById(products, cart.productId);
            return (
              <li key={cart.number} className="break-after-page last:break-after-auto">
                <p className="text-title">{text.rack}</p>
                <p className="text-[14rem] leading-none font-semibold">{cart.number}</p>
                <p className="mt-6 text-answer-wide">{product.name}</p>
                <p className="mt-2 text-answer">
                  {describeQuantities(localization, [{ productId: product.id, units: remainingUnits }], products)}
                </p>
                <p className="text-answer">{shopFloor.oven.lot(lotOf(productionDate, cart.number))}</p>
                <ul className="mt-6 grid gap-2 border-t border-line-soft pt-5 text-title">
                  {describeHours(localization, { cart, plan }, plant).map((hour) => (
                    <li key={hour} className="first-letter:uppercase">
                      {hour}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-t border-line-soft pt-5 text-answer">
                  {describeCartDestination(localization, cart, plant)}
                </p>
              </li>
            );
          })}
      </ul>
    </PaperButton>
  );
}
