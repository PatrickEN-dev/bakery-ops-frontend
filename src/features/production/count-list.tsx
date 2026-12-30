import { useState } from "react";
import { ShowAllButton } from "@/components/show-all-button";
import { useLocalization } from "@/i18n/localization-provider";
import { CountRow, type CountRowProps } from "./count-row";
import type { CountedRow } from "./counted-numbers";

type Row = Omit<CountRowProps, "onChange">;

type CountListProps = { rows: Row[]; onCount: (row: CountedRow) => void };

export function CountList({ rows, onCount }: CountListProps) {
  const { messages } = useLocalization();
  const text = messages.production;
  const [showsAll, setShowsAll] = useState(false);
  const [typedIds, setTypedIds] = useState<string[]>([]);
  const isInUse = ({ id, value, expected }: Row) => expected > 0 || value !== expected || typedIds.includes(id);
  const othersCount = rows.filter((row) => !isInUse(row)).length;

  function count(id: string, counted: number, expected: number) {
    if (!typedIds.includes(id)) setTypedIds([...typedIds, id]);
    onCount({ key: id, counted, expected });
  }

  return (
    <>
      <ul className="divide-y divide-line-soft">
        {rows
          .filter((row) => showsAll || isInUse(row))
          .map((row) => (
            <CountRow key={row.id} {...row} onChange={(counted) => count(row.id, counted, row.expected)} />
          ))}
      </ul>
      {othersCount > 0 && (
        <div className="border-t border-line-soft px-4 py-1 sheet:px-5">
          <ShowAllButton
            isOpen={showsAll}
            label={showsAll ? text.showFewer : text.showOthers(othersCount)}
            onToggle={() => setShowsAll(!showsAll)}
          />
        </div>
      )}
    </>
  );
}
