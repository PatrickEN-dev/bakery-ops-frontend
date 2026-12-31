import { findById, type Catalog } from "@/domain/catalog";
import { shareOf } from "@/domain/share";
import { lossesByReason, totalLossCents, type StoreroomLoss } from "@/domain/storeroom-losses";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LOSS_COLORS } from "./loss-colors";

type StoreroomLossChartProps = { losses: StoreroomLoss[]; catalog: Pick<Catalog, "ingredients"> };

export function StoreroomLossChart({ losses, catalog }: StoreroomLossChartProps) {
  const { messages, format } = useLocalization();
  const text = messages.ingredientLots;
  const reasons = lossesByReason(losses);
  const [largest] = reasons;
  if (!largest) return null;
  return (
    <ChartFigure
      className="wait-2 wide:col-span-2"
      title={text.lossTitle(format.wholePrice(totalLossCents(losses)))}
      note={text.lossNote}
      table={{
        columns: [messages.results.ingredient, text.reason, messages.results.day, messages.results.lost],
        wideOnlyColumns: [messages.results.day],
        rows: losses
          .toSorted((a, b) => b.occurredOn.localeCompare(a.occurredOn))
          .map(({ ingredientId, reason, occurredOn, grams, lossCents }, index) => ({
            id: `${ingredientId}-${occurredOn}-${index}`,
            cells: [
              `${findById(catalog.ingredients, ingredientId).name}, ${messages.kilograms(format.kilograms(grams))}`,
              text.reasons[reason],
              format.shortDate(occurredOn),
              format.price(lossCents),
            ],
          })),
      }}
    >
      <BarList
        bars={reasons.map(({ reason, lossCents }) => ({
          id: reason,
          name: text.reasons[reason],
          value: format.wholePrice(lossCents),
          parts: [{ share: shareOf(lossCents, largest.lossCents), color: LOSS_COLORS.bakery }],
        }))}
      />
    </ChartFigure>
  );
}
