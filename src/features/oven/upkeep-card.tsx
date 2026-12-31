import { useSuspenseQuery } from "@tanstack/react-query";
import { upkeepQuery } from "@/api/queries";
import { cn } from "@/components/cn";
import { ItemRow } from "@/components/side-panel/item-row";
import { useNow } from "@/components/use-now";
import { bakeryDateOf, type IsoDate } from "@/domain/calendar";
import { dueOn, isOverdue } from "@/domain/upkeep";
import { useLocalization } from "@/i18n/localization-provider";
import { panelItems } from "./panel-items";

export function UpkeepCard() {
  const { messages, format } = useLocalization();
  const text = messages.plantCare.upkeep;
  const { data: upkeep } = useSuspenseQuery(upkeepQuery);
  const today = bakeryDateOf(useNow());

  function describeDue(due: IsoDate | null): string {
    if (due === null) return text.never;
    if (due === today) return text.isToday;
    const date = format.dateInSentence(due);
    return due < today ? text.lateSince(date) : text.nextOn(date);
  }

  return (
    <ul className="item-cards">
      {upkeep.map((one) => {
        const due = dueOn(one);
        return (
          <li key={one.task}>
            <ItemRow item={panelItems.upkeep(one.task)} action="change" className="py-3">
              <span className="block font-semibold">{text.tasks[one.task]} </span>
              <span className={cn("block", isOverdue(due, today) ? "font-medium text-alert" : "text-soft")}>
                {describeDue(due)}
              </span>
            </ItemRow>
          </li>
        );
      })}
    </ul>
  );
}
