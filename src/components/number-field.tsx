"use client";

import { Input } from "@base-ui/react/input";
import { cn } from "cn";
import { useState, type KeyboardEvent } from "react";
import { ApiError } from "@/api/api-error";
import { MAX_UNITS } from "@/domain/production-run";
import { parseNumber } from "@/i18n/parse-number";
import { useLocalization } from "@/i18n/localization-provider";
import { showError } from "./error-toasts";

const kinds = {
  units: { storedPerTyped: 1, formatter: "units" },
  grams: { storedPerTyped: 1_000, formatter: "scaleKilograms" },
  cents: { storedPerTyped: 100, formatter: "priceInput" },
} as const;

type NumberFieldProps = {
  kind: keyof typeof kinds;
  label: string;
  value: number;
  onCommit: (value: number) => unknown;
  onClear?: () => unknown;
  onSelect?: () => void;
  maximum?: number;
  blankWhenZero?: boolean;
  isEdited?: boolean;
  className?: string;
};

export function NumberField({
  kind,
  label,
  value,
  onCommit,
  onClear,
  onSelect,
  maximum = MAX_UNITS,
  blankWhenZero = false,
  isEdited = false,
  className,
}: NumberFieldProps) {
  const { language, format } = useLocalization();
  const [draft, setDraft] = useState<string | null>(null);
  const { storedPerTyped, formatter } = kinds[kind];
  const savedText = blankWhenZero && value === 0 ? "" : format[formatter](value);

  function read(text: string): number | null {
    const typed = text.trim() === "" ? 0 : parseNumber(text, language);
    if (typed === null || typed > maximum) return null;
    if (kind === "units" && !Number.isInteger(typed)) return null;
    return Math.round(typed * storedPerTyped);
  }

  async function commit() {
    if (draft === null) return;
    if (draft.trim() === "" && onClear) {
      await Promise.allSettled([onClear()]);
    } else if (draft !== savedText) {
      const typedValue = read(draft);
      if (typedValue === null) showError(new ApiError("invalid-number"));
      else if (typedValue !== value) await Promise.allSettled([onCommit(typedValue)]);
    }
    setDraft((current) => (current === draft ? null : current));
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter") void commit();
    if (event.key === "Escape") setDraft(null);
  }

  return (
    <Input
      aria-label={label}
      inputMode={kind === "units" ? "numeric" : "decimal"}
      autoComplete="off"
      value={draft ?? savedText}
      onValueChange={setDraft}
      onFocus={(event) => {
        event.currentTarget.select();
        onSelect?.();
      }}
      onBlur={() => void commit()}
      onKeyDown={handleKeyDown}
      className={cn(
        "h-10 w-24 border-b border-line bg-transparent px-1.5 text-right text-product hover:border-ink sheet:h-8 sheet:text-body",
        isEdited && "border-ink bg-yolk-pale font-semibold",
        className,
      )}
    />
  );
}
