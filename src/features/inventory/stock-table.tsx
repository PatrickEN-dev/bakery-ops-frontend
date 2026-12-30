import { cn } from "cn";
import { stockCoverage, type IngredientNeed } from "@/domain/purchasing";
import { useLocalization } from "@/i18n/localization-provider";

const MAX_MARKS = 14;
const wideOnly = "hidden sheet:table-cell";

export function StockTable({ needs }: { needs: IngredientNeed[] }) {
  const { messages, format } = useLocalization();
  const text = messages.inventory;
  const shortFirst = needs.toSorted((a, b) => Number(b.packsToBuy > 0) - Number(a.packsToBuy > 0));
  return (
    <table aria-label={text.tableLabel} className="w-full max-w-260 self-start">
      <thead>
        <tr className="h-9 text-right align-top text-note font-stretch-88% *:font-semibold">
          <th scope="col" className="text-left">
            {text.ingredient}
          </th>
          <th scope="col" className={`${wideOnly} text-left`}>
            {text.lasts}
          </th>
          <th scope="col">{text.inStock}</th>
          <th scope="col" className={wideOnly}>
            {text.onTheWay}
          </th>
          <th scope="col" className={wideOnly}>
            {text.nextDays}
          </th>
          <th scope="col">{text.left}</th>
          <th scope="col" className={wideOnly}>
            {text.minimum}
          </th>
        </tr>
      </thead>
      <tbody>
        {shortFirst.map((need) => (
          <tr key={need.ingredient.id} className="h-20 text-right sheet:h-12">
            <th scope="row" className="text-left font-semibold">
              {need.ingredient.name}
              <Coverage need={need} className="mt-1 sheet:hidden" />
            </th>
            <td className={`${wideOnly} text-left`}>
              <Coverage need={need} />
            </td>
            <td>{format.kilograms(need.balanceGrams)}</td>
            <td className={wideOnly}>{need.orderedGrams > 0 && format.kilograms(need.orderedGrams)}</td>
            <td className={wideOnly}>{format.kilograms(need.pendingGrams)}</td>
            <td className={cn(need.packsToBuy > 0 && "font-semibold text-alert")}>
              {format.kilograms(need.projectedGrams)}
            </td>
            <td className={`${wideOnly} text-ink-soft`}>{format.kilograms(need.minimumGrams)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Coverage({ need, className }: { need: IngredientNeed; className?: string }) {
  const { messages, format } = useLocalization();
  const coverage = stockCoverage(need);
  if (!coverage) return null;
  const { coveredDays, neededDays } = coverage;
  const isShort = need.packsToBuy > 0;
  const covered = format.days(coveredDays);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 font-normal sheet:flex-nowrap", className)}>
      <span aria-hidden="true" className="flex h-3 gap-[3px] sheet:w-[207px]">
        {Array.from({ length: Math.min(MAX_MARKS, Math.ceil(Math.max(coveredDays, neededDays))) }, (_, day) => (
          <span
            key={day}
            className={cn(
              "w-2 border-[1.5px] sheet:w-3",
              isShort ? "border-alert text-alert" : day < neededDays ? "border-ink text-ink" : "border-line text-line",
            )}
          >
            <span
              className="block h-full bg-current"
              style={{ width: `${Math.min(1, Math.max(0, coveredDays - day)) * 100}%` }}
            />
          </span>
        ))}
      </span>
      <span className="text-note whitespace-nowrap text-ink-soft">
        {isShort
          ? messages.inventory.lastsDaysOf(covered, format.days(neededDays))
          : messages.inventory.lastsDays(covered)}
      </span>
    </div>
  );
}
