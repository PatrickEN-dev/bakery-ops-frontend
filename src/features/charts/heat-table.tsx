import { cn } from "cn";

const TINTS = [
  { below: 0.8, tint: "bg-heat-1" },
  { below: 0.95, tint: "bg-heat-2" },
  { below: 1.05, tint: "bg-heat-3" },
  { below: 1.2, tint: "bg-heat-4" },
];
const STRONGEST_TINT = "bg-heat-5 text-white font-semibold";

type HeatTableProps = {
  rowHeader: string;
  columns: string[];
  rows: { id: string; name: string; cells: { value: string; ratioToAverage: number }[] }[];
};

export function HeatTable({ rowHeader, columns, rows }: HeatTableProps) {
  return (
    <table className="w-full text-center text-small max-sheet:block max-sheet:text-note sheet:table-fixed sheet:border-separate sheet:border-spacing-0.5">
      <thead className="text-soft max-sheet:block">
        <tr className="max-sheet:grid max-sheet:grid-cols-7">
          <th scope="col" className="max-sheet:sr-only sheet:w-[17%]">
            <span className="sr-only">{rowHeader}</span>
          </th>
          {columns.map((column) => (
            <th key={column} scope="col" className="pb-1.5 font-normal">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-sheet:block">
        {rows.map(({ id, name, cells }) => (
          <tr key={id} className="max-sheet:grid max-sheet:grid-cols-7 max-sheet:gap-0.5 max-sheet:pt-2">
            <th scope="row" className="text-left font-medium max-sheet:col-span-7 sheet:pr-2 sheet:font-normal">
              {name}
            </th>
            {cells.map(({ value, ratioToAverage }, index) => (
              <td
                key={columns[index]}
                className={cn(
                  "h-9 rounded-mark forced-colors:border max-sheet:h-8 max-sheet:leading-8",
                  TINTS.find(({ below }) => ratioToAverage < below)?.tint ?? STRONGEST_TINT,
                )}
              >
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
