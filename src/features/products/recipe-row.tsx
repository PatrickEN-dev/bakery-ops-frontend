import type { ReactNode } from "react";
import { cn } from "@/components/cn";
import { NumberField } from "@/components/number-field";
import { MAX_STOCK_GRAMS } from "@/domain/stock";
import { useLocalization } from "@/i18n/localization-provider";

type RecipeRowProps = {
  name: string;
  cost?: string;
  grams: number;
  savedGrams: number | null;
  replacement?: string;
  problem?: string;
  startsFocused?: boolean;
  onChange: (grams: number, isRefused?: boolean) => void;
  action?: ReactNode;
};

export function RecipeRow({
  name,
  cost,
  grams,
  savedGrams,
  replacement,
  problem,
  startsFocused,
  onChange,
  action = <span className="w-11 shrink-0" />,
}: RecipeRowProps) {
  const { messages, format } = useLocalization();
  const isEdited = savedGrams !== null && grams !== savedGrams;
  const before = isEdited && messages.previously(messages.kilograms(format.recipeKilograms(savedGrams)));
  const note = [cost, before].filter(Boolean).join(", ");
  return (
    <li className="makes-room-for-problem flex min-h-15 items-center gap-1 px-3 py-1.5">
      <div className={cn("min-w-0 flex-1", replacement && "text-soft")}>
        <span className={replacement ? undefined : "font-medium"}>{replacement ?? name}</span>
        {note && !replacement && <span className="block text-note text-soft">{note}</span>}
      </div>
      {!replacement && (
        <NumberField
          kind="recipeGrams"
          label={messages.products.amountLabel(name)}
          value={grams}
          maximum={MAX_STOCK_GRAMS}
          isEdited={isEdited}
          problem={problem}
          autoFocus={startsFocused}
          onChange={onChange}
          className="w-24 shrink-0"
        />
      )}
      {action}
    </li>
  );
}
