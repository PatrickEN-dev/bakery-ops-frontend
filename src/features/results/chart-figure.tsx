import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/components/cn";
import { useLocalization } from "@/i18n/localization-provider";

type ChartFigureProps = {
  title: string;
  note: string;
  table: { columns: string[]; wideOnlyColumns?: string[]; rows: { id: string; cells: string[] }[] };
  className?: string;
  children: ReactNode;
};

export function ChartFigure({ title, note, table, className, children }: ChartFigureProps) {
  const { messages } = useLocalization();
  const titleId = useId();
  const isWideOnly = (column = "") => table.wideOnlyColumns?.includes(column);
  return (
    <section aria-labelledby={titleId} className={cn("lands row-span-2 grid grid-rows-subgrid gap-y-0", className)}>
      <div className="flex flex-col rounded-t-panel on-white px-4 pt-4 pb-5 shadow-card outline outline-transparent -outline-offset-1 [clip-path:inset(-2rem_-2rem_0)] sheet:px-6 sheet:pt-5">
        <h2 id={titleId} className="text-section font-semibold text-balance wrap-anywhere">
          {title}
        </h2>
        <p className="mt-0.5 text-small text-pretty text-soft">{note}</p>
        <div className="mt-4 flex grow flex-col">{children}</div>
      </div>
      <details className="group self-start rounded-b-panel border-t border-line-soft on-white shadow-card outline outline-transparent -outline-offset-1 [clip-path:inset(0_-2rem_-2rem)]">
        <summary className="flex h-11 items-center gap-1.5 rounded-b-panel px-4 text-small font-medium text-soft -outline-offset-2 hover:bg-tint hover:text-ink sheet:px-6">
          {messages.results.showTable}
          <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <table
          aria-labelledby={titleId}
          className="item-table w-full px-2 pb-1 sheet:px-3 max-sheet:text-small max-[22.5rem]:text-note"
        >
          <thead className="text-note text-soft">
            <tr>
              {table.columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className={cn(
                    "h-8 p-1.5 text-right font-medium first:text-left max-[22.5rem]:px-1 sheet:px-3",
                    isWideOnly(column) && "max-sheet:hidden",
                  )}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(({ id, cells: [name, ...values] }) => (
              <tr key={id} className="h-10 sheet:h-9">
                <th
                  scope="row"
                  className="px-1.5 text-left font-medium wrap-anywhere first-letter:uppercase max-sheet:w-1/2 max-sheet:hyphens-auto max-[22.5rem]:px-1 sheet:px-3"
                >
                  {name}
                </th>
                {values.map((value, index) => {
                  const column = table.columns[index + 1];
                  return (
                    <td
                      key={column}
                      className={cn(
                        "px-1.5 text-right max-[22.5rem]:px-1 sheet:px-3",
                        isWideOnly(column) && "max-sheet:hidden",
                      )}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
