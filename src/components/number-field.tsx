"use client";

import { useEffectEvent, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { SCALE_PRECISION_GRAMS } from "@/domain/production-run";
import { CENTS_PER_REAL, GRAMS_PER_KILOGRAM } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { parseDecimal, parseWholeNumber } from "@/i18n/parse-number";
import { cn } from "./cn";

const kinds = {
  units: { parse: parseWholeNumber, stepsPerTyped: 1, storedPerStep: 1, minimum: 0, formatter: "units" },
  days: { parse: parseWholeNumber, stepsPerTyped: 1, storedPerStep: 1, minimum: 1, formatter: "units" },
  grams: {
    parse: parseDecimal,
    stepsPerTyped: GRAMS_PER_KILOGRAM / SCALE_PRECISION_GRAMS,
    storedPerStep: SCALE_PRECISION_GRAMS,
    minimum: 0,
    formatter: "scaleKilograms",
  },
  recipeGrams: {
    parse: parseDecimal,
    stepsPerTyped: GRAMS_PER_KILOGRAM,
    storedPerStep: 1,
    minimum: 0,
    formatter: "recipeKilograms",
  },
  celsius: { parse: parseDecimal, stepsPerTyped: 10, storedPerStep: 0.1, minimum: 0, formatter: "degrees" },
  cents: { parse: parseDecimal, stepsPerTyped: CENTS_PER_REAL, storedPerStep: 1, minimum: 1, formatter: "priceInput" },
} as const;

const looks = {
  box: "h-11 rounded-control border border-field bg-white px-3 text-right -outline-offset-1 hover:border-ink focus:outline-2 focus:outline-accent",
  bare: "h-10.5 bg-transparent px-1 text-center outline-none",
};

const MAX_CHARACTERS = 40;

type Draft = { text: string; valueBefore: number; isRefused: boolean };

type NumberFieldProps = {
  kind: keyof typeof kinds;
  look?: keyof typeof looks;
  label: string;
  value: number;
  onChange: (value: number, isRefused?: boolean) => void;
  maximum: number;
  isEdited?: boolean;
  problem?: string;
  descriptionId?: string;
  autoFocus?: boolean;
  className?: string;
};

const bringIntoView = (message: HTMLElement | null) => message?.scrollIntoView({ block: "nearest" });

export function NumberField({
  kind,
  look = "box",
  label,
  value,
  onChange,
  maximum,
  isEdited = false,
  problem,
  descriptionId,
  autoFocus,
  className,
}: NumberFieldProps) {
  const { language, messages, format } = useLocalization();
  const problemId = useId();
  const input = useRef<HTMLInputElement>(null);
  const keepsSelection = useRef(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lastValue, setLastValue] = useState(value);
  const { parse, stepsPerTyped, storedPerStep, minimum, formatter } = kinds[kind];
  const isTyping = draft !== null && !draft.isRefused;
  const isRefused = draft?.isRefused ?? false;
  const shownText = draft?.text ?? format[formatter](value);
  const shownProblem = isRefused ? messages.numberProblems[kind](format[formatter](maximum)) : problem;
  const isInvalid = shownProblem !== undefined;
  const descriptionIds = [isInvalid && problemId, descriptionId].filter(Boolean).join(" ");

  if (value !== lastValue) {
    setLastValue(value);
    if (!isTyping) setDraft(null);
  }

  const settle = useEffectEvent(() => {
    if (document.activeElement !== input.current) finishTyping();
    else if (!isTyping) selectAll();
  });
  useLayoutEffect(() => settle(), [isTyping, shownText]);

  function selectAll() {
    input.current?.select();
    keepsSelection.current = true;
  }

  function read(text: string): number | null {
    const typed = parse(text, language);
    if (typed === null) return null;
    const steps = Math.round(typed * stepsPerTyped);
    const stored = storedPerStep < 1 ? steps / stepsPerTyped : steps * storedPerStep;
    return stored >= minimum && stored <= maximum ? stored : null;
  }

  function type(text: string) {
    const valueBefore = isTyping ? draft.valueBefore : value;
    const typedValue = read(text);
    keepsSelection.current = false;
    setDraft({ text, valueBefore, isRefused: false });
    onChange(typedValue ?? valueBefore, typedValue === null);
  }

  function finishTyping() {
    if (isTyping) setDraft(read(draft.text) === null ? { ...draft, isRefused: true } : null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      finishTyping();
    }
    if (event.key === "Escape" && draft) {
      event.preventDefault();
      onChange(draft.valueBefore);
      setDraft(null);
    }
  }

  return (
    <span className={cn("relative block focus-within:z-6", className)}>
      <input
        ref={input}
        type="text"
        aria-label={label}
        aria-invalid={isInvalid}
        aria-describedby={descriptionIds || undefined}
        inputMode={parse === parseWholeNumber ? "numeric" : "decimal"}
        autoComplete="off"
        autoFocus={autoFocus}
        maxLength={MAX_CHARACTERS}
        value={shownText}
        onChange={(event) => type(event.currentTarget.value)}
        onMouseUp={(event) => {
          if (keepsSelection.current) event.preventDefault();
          keepsSelection.current = false;
        }}
        onFocus={selectAll}
        onBlur={finishTyping}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full font-semibold",
          looks[look],
          look === "box" && isEdited && "border-butter-edge bg-butter",
          look === "box" && isInvalid && "bg-white outline-2 outline-alert focus:outline-alert",
        )}
      />
      {isInvalid && (
        <span
          ref={bringIntoView}
          role="alert"
          className={cn(
            "pointer-events-none absolute top-full z-5 mt-2 w-58 animate-appear rounded-control bg-ink px-3 py-2 text-left text-note font-medium text-white shadow-hint",
            look === "bare" ? "-right-10.5" : "right-0",
          )}
        >
          <span className="sr-only">{label}: </span>
          <span id={problemId}>{shownProblem}</span>
        </span>
      )}
    </span>
  );
}
