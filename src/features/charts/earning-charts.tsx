import type { Catalog } from "@/domain/catalog";
import { rawMaterialMargin, recipeCost } from "@/domain/costing";
import { recordsIn, type DeliveryRecord, type Period } from "@/domain/history";
import { ingredientSpending, summarizeEarnings } from "@/domain/sales";
import { shareOf } from "@/domain/share";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { ChartKey } from "./chart-key";
import { DotChart } from "./dot-chart";

const INGREDIENTS_SHOWN = 6;

type EarningChartsProps = { catalog: Catalog; history: DeliveryRecord[]; period: Period };

export function EarningCharts({ catalog, history, period }: EarningChartsProps) {
  const records = recordsIn(history, period);
  return (
    <div className="grid gap-3 sheet:gap-4 desk:grid-cols-2">
      <EarningsByProduct catalog={catalog} records={records} />
      <SpendingByIngredient catalog={catalog} records={records} />
      <SalesAndMargin catalog={catalog} records={records} />
    </div>
  );
}

type RecordsProps = { catalog: Catalog; records: DeliveryRecord[] };

function EarningsByProduct({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const products = catalog.products
    .map(({ id, name }) => ({
      id,
      name,
      ...summarizeEarnings(records.filter(({ productId }) => productId === id)),
    }))
    .toSorted((a, b) => b.leftCents - a.leftCents);
  const largestCents = Math.max(
    ...products.map(({ salesCents, ingredientsCents }) => Math.max(salesCents, ingredientsCents)),
  );
  return (
    <ChartFigure
      title={text.bestProduct(products[0]?.name ?? "")}
      note={text.earningsNote}
      table={{
        columns: [text.product, text.sold, text.ingredients, text.left],
        rows: products.map(({ id, name, salesCents, ingredientsCents, leftCents }) => ({
          id,
          cells: [name, format.wholePrice(salesCents), format.wholePrice(ingredientsCents), format.wholePrice(leftCents)],
        })),
      }}
    >
      <ChartKey
        entries={[
          { name: text.left, swatch: "bg-chart-green" },
          { name: text.ingredients, swatch: "bg-chart-context" },
        ]}
      />
      <BarList
        bars={products.map(({ id, name, ingredientsCents, leftCents }) => ({
          id,
          name,
          value: format.wholePrice(leftCents),
          parts: [
            { share: shareOf(leftCents, largestCents), color: "bg-chart-green" },
            { share: shareOf(ingredientsCents, largestCents), color: "bg-chart-context" },
          ],
        }))}
      />
    </ChartFigure>
  );
}

function SpendingByIngredient({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const names = new Map(catalog.ingredients.map(({ id, name }) => [id, name]));
  const spending = ingredientSpending(records, catalog).map(({ ingredientId, costCents }) => ({
    id: ingredientId,
    name: names.get(ingredientId) ?? "",
    costCents,
    color: "bg-chart-green",
  }));
  const totalCents = spending.reduce((total, { costCents }) => total + costCents, 0);
  const others = spending.slice(INGREDIENTS_SHOWN);
  const shown = [
    ...spending.slice(0, INGREDIENTS_SHOWN),
    {
      id: "others",
      name: text.others(others.length),
      costCents: others.reduce((total, { costCents }) => total + costCents, 0),
      color: "bg-chart-context",
    },
  ];
  const [largest] = spending;
  const largestCents = Math.max(...shown.map(({ costCents }) => costCents));
  return (
    <ChartFigure
      title={text.largestIngredient(
        largest?.name ?? "",
        format.wholePercent(shareOf(largest?.costCents ?? 0, totalCents)),
      )}
      note={text.spendingNote}
      table={{
        columns: [text.ingredient, text.cost, text.share],
        rows: spending.map(({ id, name, costCents }) => ({
          id,
          cells: [name, format.wholePrice(costCents), format.percent(shareOf(costCents, totalCents))],
        })),
      }}
    >
      <BarList
        bars={shown.map(({ id, name, costCents, color }) => ({
          id,
          name,
          value: format.wholePrice(costCents),
          parts: [{ share: shareOf(costCents, largestCents), color }],
        }))}
      />
    </ChartFigure>
  );
}

function SalesAndMargin({ catalog, records }: RecordsProps) {
  const { messages, format } = useLocalization();
  const text = messages.charts;
  const products = catalog.products
    .flatMap((product) => {
      const margin = rawMaterialMargin(
        product.salePriceCents,
        recipeCost(product, catalog.ingredients).unitCostCents,
      );
      const { salesCents } = summarizeEarnings(records.filter(({ productId }) => productId === product.id));
      return margin ? [{ id: product.id, name: product.name, cents: salesCents, rate: margin.marginRate }] : [];
    })
    .toSorted((a, b) => b.rate - a.rate);
  const lowest = products.at(-1);
  if (!lowest) return null;
  return (
    <ChartFigure
      className="desk:col-span-2"
      title={text.lowestMargin(lowest.name, format.wholePercent(lowest.rate))}
      note={text.marginNote}
      table={{
        columns: [text.product, text.sold, text.margin],
        rows: products.map(({ id, name, cents, rate }) => ({
          id,
          cells: [name, format.wholePrice(cents), format.percent(rate)],
        })),
      }}
    >
      <div className="max-sheet:hidden">
        <DotChart dots={products} highlightedId={lowest.id} />
      </div>
      <div className="sheet:hidden">
        <BarList
          bars={products.map(({ id, name, rate }) => ({
            id,
            name,
            value: format.wholePercent(rate),
            parts: [{ share: rate, color: id === lowest.id ? "bg-chart-amber" : "bg-chart-green" }],
          }))}
        />
      </div>
    </ChartFigure>
  );
}
