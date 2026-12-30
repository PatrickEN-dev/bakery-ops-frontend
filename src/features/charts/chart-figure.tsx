import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Panel } from "@/components/panel";
import { useLocalization } from "@/i18n/localization-provider";

type ChartFigureProps = {
  title: string;
  note: string;
  table?: { columns: string[]; rows: { id: string; cells: string[] }[] };
  className?: string;
  children: ReactNode;
};

export function ChartFigure({ title, note, table, className, children }: ChartFigureProps) {
  const { messages } = useLocalization();
  const titleId = useId();
  return (
    <Panel aria-labelledby={titleId} className={cn("flex flex-col", className)}>
      <div className="grow px-4 pt-4 pb-5 sheet:px-6 sheet:pt-5">
        <h2 id={titleId} className="text-section font-semibold text-balance">
          {title}
        </h2>
        <p className="mt-0.5 text-small text-pretty text-soft">{note}</p>
        <div className="mt-4">{children}</div>
      </div>
      {table && (
        <details className="group border-t border-line-soft">
          <summary className="flex h-11 items-center gap-1.5 rounded-b-panel px-4 text-small font-medium text-soft -outline-offset-2 hover:bg-tint hover:text-ink sheet:px-6">
            {messages.charts.showTable}
            <ChevronDown aria-hidden="true" className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <table aria-labelledby={titleId} className="data-table max-sheet:text-small max-[22.5rem]:text-note">
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(({ id, cells: [name, ...values] }) => (
                <tr key={id}>
                  <th scope="row" className="first-letter:uppercase">
                    {name}
                  </th>
                  {values.map((value, index) => (
                    <td key={table.columns[index + 1]}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </Panel>
  );
}
