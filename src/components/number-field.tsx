"use client";

import { cn } from "cn";
import { useEffect, useEffectEvent, useId, useState, type KeyboardEvent } from "react";
import { parseDecimal, parseWholeNumber } from "@/i18n/parse-number";
import { SCALE_PRECISION_GRAMS } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";

const kinds = {
  units: { parse: parseWholeNumber, stepsPerTyped: 1, storedPerStep: 1, formatter: "units" },
  grams: {
    parse: parseDecimal,
    stepsPerTyped: 1_000 / SCALE_PRECISION_GRAMS,
    storedPerStep: SCALE_PRECISION_GRAMS,
    formatter: "scaleKilograms",
  },
  cents: { parse: parseDecimal, stepsPerTyped: 100, storedPerStep: 1, formatter: "priceInput" },
} as const;

const MAX_CHARACTERS = 12;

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
  maximum = Infinity,
  blankWhenZero = false,
  isEdited = false,
  className,
}: NumberFieldProps) {
  const { language, messages, format } = useLocalization();
  const problemId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [refusedDraft, setRefusedDraft] = useState<string | null>(null);
  const { parse, stepsPerTyped, storedPerStep, formatter } = kinds[kind];
  const savedText = blankWhenZero && value === 0 ? "" : format[formatter](value);
  const problem = messages.numberProblems[kind](format.units(maximum));
  const isRefused = draft !== null && draft === refusedDraft;

  function read(text: string): number | null {
    if (text.trim() === "") return blankWhenZero ? 0 : null;
    const typed = parse(text, language);
    if (typed === null) return null;
    const stored = Math.round(typed * stepsPerTyped) * storedPerStep;
    return stored <= maximum ? stored : null;
  }

  async function commit() {
    if (draft === null) return;
    if (draft.trim() === "" && onClear) {
      await Promise.allSettled([onClear()]);
    } else if (draft !== savedText) {
      const typedValue = read(draft);
      if (typedValue === null) {
        setRefusedDraft(draft);
        return;
      }
      if (typedValue !== value) await Promise.allSettled([onCommit(typedValue)]);
    }
    setDraft((current) => (current === draft ? null : current));
  }

  const commitBeforeLeaving = useEffectEvent(() => void commit());
  useEffect(() => () => commitBeforeLeaving(), []);

  async function commitAndSelect(input: HTMLInputElement) {
    await commit();
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.select();
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitAndSelect(event.currentTarget);
    }
    if (event.key === "Escape") setDraft(null);
  }

  return (
    <span className={cn("relative inline-block w-24", className)}>
      <input
        type="text"
        aria-label={label}
        aria-invalid={isRefused}
        aria-describedby={isRefused ? problemId : undefined}
        ref={(input) => input?.setCustomValidity(isRefused ? problem : "")}
        inputMode={kind === "units" ? "numeric" : "decimal"}
        autoComplete="off"
        maxLength={MAX_CHARACTERS}
        value={draft ?? savedText}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onFocus={(event) => {
          event.currentTarget.select();
          onSelect?.();
        }}
        onBlur={() => void commit()}
        onKeyDown={handleKeyDown}
        className={cn(
          "h-10 w-full border-b border-line bg-transparent px-1.5 text-right text-product hover:border-ink sheet:h-8 sheet:text-body",
          isEdited && "border-ink bg-yolk-pale font-semibold",
          isRefused && "border-alert text-alert",
        )}
      />
      {isRefused && (
        <span
          id={problemId}
          role="alert"
          className="absolute top-full right-0 z-2 mt-1 w-max max-w-60 rounded-control bg-alert px-2 py-1 text-left text-note font-normal text-white"
        >
          {problem}
        </span>
      )}
    </span>
  );
}
