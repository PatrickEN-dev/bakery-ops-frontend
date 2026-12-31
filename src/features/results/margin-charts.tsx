import { ChartKey } from "@/components/charts/chart-key";
import type { Catalog } from "@/domain/catalog";
import { recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import { summarizeResults } from "@/domain/results";
import { ingredientSpending, summarizeEarnings } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { PieChart } from "./pie-chart";

const INGREDIENTS_SHOWN = 6;

type MarginChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function MarginCharts({ catalog, history, period }: MarginChartsProps) {
  const records = recordsIn(history, period);
  return (
    <div className="grid gap-3 sheet:gap-4 wide:grid-cols-3">
      <SaleBreakdown history={history} period={period} />
      <MarginByProduct catalog={catalog} records={records} />
      <SpendingByIngredient catalog={catalog} records={records} />
    </div>
  );
}

function SaleBreakdown({ history, period }: Pick<MarginChartsProps, "history" | "period">) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const { salesCents, marginCents, marginRate, soldIngredientsCents, lossCents } = summarizeResults(history, period);
  const parts = [
    { id: "margin", name: text.margin, cents: marginCents, stroke: "stroke-chart-brown", swatch: "bg-chart-brown" },
    {
      id: "ingredients",
      name: text.soldIngredients,
      cents: soldIngredientsCents,
      stroke: "stroke-chart-context",
      swatch: "bg-chart-context",
    },
    {
      id: "losses",
      name: text.topics.losses,
      cents: lossCents,
      stroke: "stroke-chart-gold",
      swatch: "bg-chart-gold",
    },
  ].map((part) => ({ ...part, share: shareOf(part.cents, salesCents) }));
  return (
    <ChartFigure
      title={marginCents > 0 ? text.outOfEachReal(format.price(marginRate * CENTS_PER_REAL)) : text.saleBreakdown}
      note={text.marginNote}
      table={{
        columns: [text.part, text.value, text.share],
        rows: parts.map(({ id, name, cents, share }) => ({
          id,
          cells: [name, format.wholePrice(cents), format.percent(share)],
        })),
      }}
    >
      <PieChart parts={parts} />
    </ChartFigure>
  );
}

type RecordsProps = { catalog: Catalog; records: DeliveryRecord[] };

function MarginByProduct({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const products = catalog.products
    .filter(({ id }) => records.some(({ productId }) => productId === id))
    .map(({ id, name }) => ({
      id,
      name,
      ...summarizeEarnings(records.filter(({ productId }) => productId === id)),
    }))
    .toSorted((a, b) => b.leftCents - a.leftCents);
  const [best] = products;
  const totalLeftCents = summarizeEarnings(records).leftCents;
  const largestCents = Math.max(
    ...products.map(({ salesCents, ingredientsCents }) => Math.max(salesCents, ingredientsCents)),
  );
  return (
    <ChartFigure
      className="wait-1 wide:col-span-2"
      title={text.largestEarner(best?.name ?? "", format.wholePercent(shareOf(best?.leftCents ?? 0, totalLeftCents)))}
      note={text.earningsNote}
      table={{
        columns: [text.product, text.sold, text.ingredients, text.margin, text.marginRate],
        wideOnlyColumns: [text.ingredients],
        rows: products.map(({ id, name, salesCents, ingredientsCents, leftCents, leftRate }) => ({
          id,
          cells: [
            name,
            format.wholePrice(salesCents),
            format.wholePrice(ingredientsCents),
            format.wholePrice(leftCents),
            format.wholePercent(leftRate),
          ],
        })),
      }}
    >
      <ChartKey
        entries={[
          { name: text.margin, swatch: "bg-chart-brown" },
          { name: text.ingredients, swatch: "bg-chart-context" },
        ]}
      />
      <BarList
        valueHeading={text.margin}
        bars={products.map(({ id, name, ingredientsCents, leftCents }) => ({
          id,
          name,
          value: format.wholePrice(leftCents),
          parts: [
            { share: shareOf(leftCents, largestCents), color: "bg-chart-brown" },
            { share: shareOf(ingredientsCents, largestCents), color: "bg-chart-context" },
          ],
        }))}
      />
    </ChartFigure>
  );
}

function SpendingByIngredient({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const names = new Map(catalog.ingredients.map(({ id, name }) => [id, name]));
  const spending = ingredientSpending(records, catalog).map(({ ingredientId, grams, costCents }) => ({
    id: ingredientId,
    name: names.get(ingredientId) ?? "",
    grams,
    costCents,
  }));
  const totalCents = spending.reduce((total, { costCents }) => total + costCents, 0);
  const others = spending.slice(INGREDIENTS_SHOWN);
  const shown = [
    ...spending.slice(0, INGREDIENTS_SHOWN),
    {
      id: "others",
      name: text.others(others.length),
      costCents: others.reduce((total, { costCents }) => total + costCents, 0),
    },
  ];
  const [largest] = spending;
  const largestCents = Math.max(...shown.map(({ costCents }) => costCents));
  return (
    <ChartFigure
      className="wait-2 wide:col-span-3"
      title={text.largestIngredient(
        largest?.name ?? "",
        format.wholePercent(shareOf(largest?.costCents ?? 0, totalCents)),
        format.wholePrice(totalCents),
      )}
      note={text.spendingNote}
      table={{
        columns: [text.ingredient, messages.closedNights.kilogramsUsed, text.cost, text.share],
        rows: spending.map(({ id, name, grams, costCents }) => ({
          id,
          cells: [
            name,
            format.roundedKilograms(grams),
            format.wholePrice(costCents),
            format.percent(shareOf(costCents, totalCents)),
          ],
        })),
      }}
    >
      <BarList
        bars={shown.map(({ id, name, costCents }) => ({
          id,
          name,
          value: format.wholePrice(costCents),
          parts: [{ share: shareOf(costCents, largestCents), color: "bg-chart-context" }],
        }))}
      />
    </ChartFigure>
  );
}
