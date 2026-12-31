import type { PathPart } from "@/components/path";
import type { Catalog } from "@/domain/catalog";
import { LOSS_CAUSES } from "@/domain/night-floor";
import { nightPath, nightYield, type ClosedRun, type RecipeDifference } from "@/domain/night-path";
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
  { products, ingredients }: Pick<Catalog, "products" | "ingredients">,
): ClosedNight {
  const { messages, format } = localization;
  const text = messages.production;
  const { above, below, lostUnits, lossCents, ...path } = nightPath(run);
  const describe = (quantities: readonly ProductQuantity[]) => describeQuantities(localization, quantities, products);
  const { losses = [] } = run;
  const made = [...run.produced, ...losses];
  const missing = quantitiesBeyond(run.orders, made);
  const leftOver = quantitiesBeyond(run.produced, run.dispatched);
  const causesTold = [
    ...LOSS_CAUSES.map((cause) => ({ cause, quantities: losses.filter((loss) => loss.cause === cause) })),
    { cause: "left-over", quantities: leftOver } as const,
  ]
    .filter(({ quantities }) => quantities.length > 0)
    .map(({ cause, quantities }) => describeLoss(localization, cause, quantities, products));

  const answer = () => {
    if (above?.isLarge) {
      const { fact, worth } = describeAboveRecipe(localization, above, ingredients);
      return { title: fact, note: `${worth} ${text.gave(format.percent(nightYield(run) ?? 0))}` };
    }
    if (below?.isLarge) {
      return {
        title: text.belowRecipe(describeIngredientUse(localization, below.costliest, ingredients)),
        note: text.checkScale,
      };
    }
    if (lostUnits > 0) {
      return {
        title: text.closedWithLoss(format.price(lossCents)),
        note:
          losses.length > 0
            ? messages.shopFloor.loss.lostTonight(lostUnits, describe([...losses, ...leftOver]))
            : text.stayed(lostUnits, describe(leftOver)),
      };
    }
    if (totalUnits(made) === 0) return { title: text.closedEmpty, note: text.nothingMade };
    return { title: text.closedWithoutLoss, note: above || below ? text.almostRightNight : text.rightNight };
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
            details: losses.length > 0 ? causesTold : [describe(leftOver)],
          }
        : { kind: "no-loss", text: text.nothingStayed },
      {
        kind: "stage",
        label: text.toCustomers,
        value: format.wholePrice(path.shippedCents),
        details: [describe(run.dispatched)],
      },
    ],
  };
}
