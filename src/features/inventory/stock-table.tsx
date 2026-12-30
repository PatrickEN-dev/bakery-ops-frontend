import { cn } from "cn";
import { DayMarks } from "@/components/marks";
import { Panel } from "@/components/panel";
import { stockCoverage, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

export function StockTable({ needs }: { needs: IngredientNeed[] }) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const shortFirst = needs.toSorted((a, b) => Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0));
  return (
    <Panel>
      <table aria-label={text.tableLabel} className="data-table sheet:[&_tr>:not(:first-child)]:pl-1.5 sheet:max-wide:[&_tr>:not(:last-child)]:pr-2">
        <thead>
          <tr>
            <th scope="col">{text.ingredient}</th>
            <th scope="col" className="align-start max-sheet:hidden">
              {text.lasts}
            </th>
            <th scope="col">{text.inStock}</th>
            <th scope="col" className="max-sheet:hidden">
              {text.onTheWay}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.stillToBake}
            </th>
            <th scope="col" className="max-sheet:pr-4">
              {text.left}
            </th>
            <th scope="col" className="max-sheet:hidden">
              {text.minimum}
            </th>
          </tr>
        </thead>
        <tbody>
          {shortFirst.map((need) => {
            const isShort = need.packsToBuy > 0;
            return (
              <tr key={need.ingredient.id} className={cn("max-sheet:*:py-2.5 sheet:whitespace-nowrap", isShort && "is-short")}>
                <th scope="row">
                  {need.ingredient.name}
                  <Coverage need={need} className="mt-1.5 sheet:hidden" />
                </th>
                <td className="align-start max-sheet:hidden">
                  <Coverage need={need} />
                </td>
                <td>{format.kilograms(need.balanceGrams)}</td>
                <td className="max-sheet:hidden">
                  {need.orderedGrams > 0 && format.kilograms(need.orderedGrams)}
                </td>
                <td className="max-sheet:hidden">{format.kilograms(need.pendingGrams)}</td>
                <td className={cn("max-sheet:pr-4", isShort && "font-semibold text-alert")}>
                  {format.kilograms(need.projectedGrams)}
                </td>
                <td className="text-soft max-sheet:hidden">{format.kilograms(need.minimumGrams)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

function Coverage({ need, className }: { need: IngredientNeed; className?: string }) {
  const { messages, format } = useLocalization();
  const coverage = stockCoverage(need);
  if (!coverage) return null;
  const { coveredDays, neededDays } = coverage;
  const isShort = need.packsToBuy > 0;
  return (
    <div className={cn("flex items-center gap-x-2.5 gap-y-1 font-normal max-sheet:flex-wrap", className)}>
      <DayMarks days={coveredDays} neededDays={neededDays} isShort={isShort} />
      {isShort ? (
        <strong className="whitespace-nowrap text-alert max-sheet:text-note sheet:whitespace-normal">
          {messages.inventory.shortBy(format.missingKilograms(need.missingGrams))}
        </strong>
      ) : (
        <span className="max-sheet:text-note max-sheet:whitespace-nowrap max-sheet:text-soft">
          {format.days(coveredDays)}
          <span className="sheet:hidden"> {messages.inventory.days}</span>
        </span>
      )}
    </div>
  );
}
