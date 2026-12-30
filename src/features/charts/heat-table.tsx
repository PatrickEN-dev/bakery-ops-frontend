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
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-small max-sheet:text-note max-[22.5rem]:text-[0.6875rem]">
      <thead className="text-soft">
        <tr>
          <th scope="col" className="w-[30%] sheet:w-[17%]">
            <span className="sr-only">{rowHeader}</span>
          </th>
          {columns.map((column) => (
            <th key={column} scope="col" className="pb-1.5 font-normal">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ id, name, cells }) => (
          <tr key={id}>
            <th scope="row" className="pr-2 text-left leading-tight font-normal">
              {name}
            </th>
            {cells.map(({ value, ratioToAverage }, index) => (
              <td
                key={columns[index]}
                className={cn(
                  "h-9 rounded-mark forced-colors:border",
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
