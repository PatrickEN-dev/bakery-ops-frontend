"use client";

import { cn } from "cn";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { SCALE_PRECISION_GRAMS } from "@/domain/production-run";
import { CENTS_PER_REAL, GRAMS_PER_KILOGRAM } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { parseDecimal, parseWholeNumber } from "@/i18n/parse-number";

const kinds = {
  units: { parse: parseWholeNumber, stepsPerTyped: 1, storedPerStep: 1, minimum: 0, formatter: "units" },
  grams: {
    parse: parseDecimal,
    stepsPerTyped: GRAMS_PER_KILOGRAM / SCALE_PRECISION_GRAMS,
    storedPerStep: SCALE_PRECISION_GRAMS,
    minimum: 0,
    formatter: "scaleKilograms",
  },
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
  onChange: (value: number) => void;
  maximum: number;
  isEdited?: boolean;
  descriptionId?: string;
  autoFocus?: boolean;
  className?: string;
};

export function NumberField({
  kind,
  look = "box",
  label,
  value,
  onChange,
  maximum,
  isEdited = false,
  descriptionId,
  autoFocus,
  className,
}: NumberFieldProps) {
  const { language, messages, format } = useLocalization();
  const problemId = useId();
  const input = useRef<HTMLInputElement>(null);
  const isPressThatFocuses = useRef(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lastValue, setLastValue] = useState(value);
  const { parse, stepsPerTyped, storedPerStep, minimum, formatter } = kinds[kind];
  const isTyping = draft !== null && !draft.isRefused;
  const isRefused = draft?.isRefused ?? false;
  const shownText = draft?.text ?? format[formatter](value);
  const descriptionIds = [isRefused && problemId, descriptionId].filter(Boolean).join(" ");

  if (value !== lastValue) {
    setLastValue(value);
    if (!isTyping) setDraft(null);
  }

  useLayoutEffect(() => {
    if (!isTyping && document.activeElement === input.current) input.current?.select();
  }, [isTyping, shownText]);

  function read(text: string): number | null {
    const typed = parse(text, language);
    if (typed === null) return null;
    const stored = Math.round(typed * stepsPerTyped) * storedPerStep;
    return stored >= minimum && stored <= maximum ? stored : null;
  }

  function type(text: string) {
    setDraft({ text, valueBefore: isTyping ? draft.valueBefore : value, isRefused: false });
    const typedValue = read(text);
    if (typedValue !== null && typedValue !== value) onChange(typedValue);
  }

  function finishTyping() {
    if (!isTyping) return;
    if (read(draft.text) !== null) {
      setDraft(null);
      return;
    }
    setDraft({ ...draft, isRefused: true });
    setLastValue(draft.valueBefore);
    if (draft.valueBefore !== value) onChange(draft.valueBefore);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      finishTyping();
    }
    if (event.key === "Escape" && draft) {
      event.preventDefault();
      if (draft.valueBefore !== value) onChange(draft.valueBefore);
      setDraft(null);
    }
  }

  return (
    <span className={cn("relative block focus-within:z-6", className)}>
      <input
        ref={input}
        type="text"
        aria-label={label}
        aria-invalid={isRefused}
        aria-describedby={descriptionIds || undefined}
        inputMode={kind === "units" ? "numeric" : "decimal"}
        autoComplete="off"
        autoFocus={autoFocus}
        maxLength={MAX_CHARACTERS}
        value={shownText}
        onChange={(event) => type(event.currentTarget.value)}
        onMouseDown={(event) => {
          isPressThatFocuses.current = document.activeElement !== event.currentTarget;
        }}
        onMouseUp={(event) => {
          if (isPressThatFocuses.current) event.preventDefault();
          isPressThatFocuses.current = false;
        }}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={finishTyping}
        onKeyDown={handleKeyDown}
        className={cn(
          "w-full font-semibold",
          looks[look],
          look === "box" && isEdited && "border-butter-edge bg-butter",
          look === "box" && isRefused && "bg-white outline-2 outline-alert focus:outline-alert",
        )}
      />
      {isRefused && (
        <span
          role="alert"
          className={cn(
            "pointer-events-none absolute top-full z-5 mt-2 w-58 animate-appear rounded-control bg-ink px-3 py-2 text-left text-note font-medium text-white shadow-hint",
            look === "bare" ? "-right-10.5" : "right-0",
          )}
        >
          <span className="sr-only">{label}: </span>
          <span id={problemId}>{messages.numberProblems[kind](format[formatter](maximum))}</span>
        </span>
      )}
    </span>
  );
}
