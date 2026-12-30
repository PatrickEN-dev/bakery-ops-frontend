"use client";

import { cn } from "cn";
import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type Ref } from "react";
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

const looks = {
  box: "h-11 rounded-field border border-field bg-white px-2 text-section -outline-offset-1 hover:border-ink sheet:h-8 sheet:text-body",
  cell: "h-[2.1875rem] bg-transparent px-2 -outline-offset-2 hover:bg-tint hover:shadow-[inset_0_0_0_1px_var(--color-field)] roomy:px-3",
  tallCell:
    "h-[3.1875rem] bg-transparent px-2 pb-4 -outline-offset-2 hover:bg-tint hover:shadow-[inset_0_0_0_1px_var(--color-field)] roomy:px-3",
};

const MAX_CHARACTERS = 12;

type NumberFieldProps = {
  ref?: Ref<HTMLInputElement>;
  kind: keyof typeof kinds;
  look?: keyof typeof looks;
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
  ref,
  kind,
  look = "box",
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
  const textBeingSaved = useRef<string | null>(null);
  const textOf = (stored: number) => (blankWhenZero && stored === 0 ? "" : format[formatter](stored));
  const savedText = textOf(value);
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
    if (draft === null || draft === textBeingSaved.current) return;
    const erased = draft.trim() === "" && onClear;
    const typedValue = erased ? null : read(draft);
    if (!erased && typedValue === null) {
      setRefusedDraft(draft);
      return;
    }
    const text = typedValue === null ? draft : textOf(typedValue);
    setDraft(text);
    if (erased || typedValue !== value) {
      textBeingSaved.current = text;
      await Promise.allSettled([typedValue === null ? onClear?.() : onCommit(typedValue)]);
      textBeingSaved.current = null;
    }
    setDraft((current) => (current === text ? null : current));
  }

  const commitBeforeLeaving = useEffectEvent(() => void commit());
  useEffect(() => () => commitBeforeLeaving(), []);

  async function commitAndSelect(input: HTMLInputElement) {
    const saving = commit();
    selectOnNextFrame(input);
    await saving;
    if (input.value === "") selectOnNextFrame(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitAndSelect(event.currentTarget);
    }
    if (event.key === "Escape") setDraft(null);
  }

  return (
    <span
      className={cn(
        "relative block focus-within:z-6",
        look === "box" && "w-28",
        look !== "box" &&
          isEdited &&
          "after:pointer-events-none after:absolute after:top-0 after:right-0 after:border-[3.5px] after:border-transparent after:border-t-ink after:border-r-ink",
        className,
      )}
    >
      <input
        ref={ref}
        type="text"
        aria-label={label}
        aria-invalid={isRefused}
        aria-describedby={isRefused ? problemId : undefined}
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
          "w-full text-right focus:outline-2 focus:outline-accent",
          looks[look],
          isEdited && "border-butter-edge bg-butter font-semibold",
          isRefused && "bg-white outline-2 outline-alert focus:outline-alert",
        )}
      />
      {isRefused && (
        <span
          id={problemId}
          role="alert"
          className={cn(
            "pointer-events-none absolute top-full right-0 z-5 mt-2 w-58 animate-appear rounded-control bg-ink px-3 py-2 text-left text-note font-medium text-white shadow-hint",
            look !== "box" && "[td:nth-child(2)_&]:right-auto [td:nth-child(2)_&]:left-0",
          )}
        >
          {problem}
        </span>
      )}
    </span>
  );
}

function selectOnNextFrame(input: HTMLInputElement) {
  requestAnimationFrame(() => {
    if (document.activeElement === input) input.select();
  });
}
