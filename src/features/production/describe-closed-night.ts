import type { PathPart } from "@/components/path";
import { findById, type Catalog } from "@/domain/catalog";
import { LOSS_CAUSES } from "@/domain/night-floor";
import { nightPath, nightYield, type ClosedRun, type RecipeDifference } from "@/domain/night-path";
import type { WrittenRacks } from "@/domain/night-steps";
import { shortDeliveries } from "@/domain/past-night";
import { quantitiesBeyond, totalUnits, type ProductQuantity } from "@/domain/production-run";
import { describeLoss } from "@/i18n/describe-loss";
import { describeQuantities } from "@/i18n/describe-quantities";
import { describeAboveRecipe, describeIngredientUse } from "@/i18n/describe-recipe-difference";
import type { Localization } from "@/i18n/localization";

const OTHER_INGREDIENTS_NAMED = 1;

type ClosedNight = { title: string; note: string; parts: PathPart[] };

export function describeClosedNight(
  localization: Localization,
  run: ClosedRun,
  { products, ingredients, customers }: Pick<Catalog, "products" | "ingredients" | "customers">,
  racks: WrittenRacks,
): ClosedNight {
  const { messages, format } = localization;
  const text = messages.production;
  const { closed, leftOver: leftOverText } = messages.doughRoom;
  const { above, below, lostUnits, lossCents, ...path } = nightPath(run);
  const describe = (quantities: readonly ProductQuantity[]) => describeQuantities(localization, quantities, products);
  const { losses = [], leftOverDestination, deliveryDates } = run;
  const laterDays = deliveryDates.slice(1).map(format.weekdayInSentence);
  const made = [...run.produced, ...losses];
  const missing = quantitiesBeyond(run.orders, made);
  const leftOver = quantitiesBeyond(run.produced, run.dispatched);
  const causesTold = [
    ...LOSS_CAUSES.map((cause) => ({ cause, quantities: losses.filter((loss) => loss.cause === cause) })),
    { cause: "left-over", quantities: leftOver } as const,
  ]
    .filter(({ quantities }) => quantities.length > 0)
    .map(({ cause, quantities }) => describeLoss(localization, cause, quantities, products));

  const short = shortDeliveries(run);
  const withRacks = (note: string) =>
    racks.unwritten > 0 ? `${note} ${closed.unwritten(racks.unwritten, racks.total)}` : note;

  const answer = () => {
    if (totalUnits(made) === 0) return { title: text.closedEmpty, note: text.nothingMade };
    if (short.length > 0) {
      const names = short.map(({ customerId }) => findById(customers, customerId).shortName);
      return {
        title: text.fewerThanOrders(describe(short.flatMap((delivery) => delivery.missing))),
        note: withRacks(closed.gotLess(format.list(names))),
      };
    }
    if (above?.isLarge) {
      const { fact, worth } = describeAboveRecipe(localization, above, ingredients);
      return { title: fact, note: withRacks(`${worth} ${text.gave(format.percent(nightYield(run) ?? 0))}`) };
    }
    if (below?.isLarge) {
      return {
        title: text.belowRecipe(describeIngredientUse(localization, below.costliest, ingredients)),
        note: withRacks(text.checkScale),
      };
    }
    if (lostUnits > 0) {
      return {
        title: text.closedWithLoss(format.price(lossCents)),
        note: withRacks(
          losses.length > 0
            ? messages.shopFloor.loss.lostTonight(lostUnits, describe([...losses, ...leftOver]))
            : text.stayed(lostUnits, describe(leftOver)),
        ),
      };
    }
    return {
      title: racks.unwritten > 0 ? closed.butUnwritten(racks.unwritten, racks.total) : text.closedWithoutLoss,
      note: above || below ? text.almostRightNight : text.rightNight,
    };
  };

  const differencePart = (label: string, { costliest, others, costCents }: RecipeDifference): PathPart => ({
    kind: "loss",
    label,
    value: format.roundedPrice(costCents),
    details: [costliest, ...others.slice(0, OTHER_INGREDIENTS_NAMED)].map((use) =>
      describeIngredientUse(localization, use, ingredients),
    ),
  });

  return {
    ...answer(),
    parts: [
      {
        kind: "stage",
        label: text.leftTheStock,
        value: format.wholePrice(path.pickedCents),
        details: [messages.kilograms(format.kilograms(path.pickedGrams))],
      },
      ...(above ? [differencePart(text.usedAbove, above)] : []),
      ...(below ? [differencePart(text.usedBelow, below)] : []),
      ...(above || below ? [] : [{ kind: "no-loss", text: text.usedAsAsked } as const]),
      {
        kind: "stage",
        label: text.ready,
        value: format.wholePrice(path.madeCents),
        details: [describe(made), ...(missing.length > 0 ? [text.fewerThanOrders(describe(missing))] : [])],
      },
      lostUnits > 0
        ? {
            kind: "loss",
            label: losses.length > 0 ? messages.shopFloor.loss.lostInProduction : messages.results.lostInTheBakery,
            value: format.roundedPrice(lossCents),
            details: [
              ...(losses.length > 0 ? causesTold : [describe(leftOver)]),
              ...(leftOver.length > 0 && leftOverDestination
                ? [leftOverText.went(messages.shopFloor.loss.destinations[leftOverDestination])]
                : []),
            ],
          }
        : { kind: "no-loss", text: laterDays.length > 0 ? closed.waits(format.list(laterDays)) : text.nothingStayed },
      {
        kind: "stage",
        label: text.toCustomers,
        value: format.wholePrice(path.shippedCents),
        details: [describe(run.dispatched)],
      },
    ],
  };
}
