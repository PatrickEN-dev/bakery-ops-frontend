"use client";

import { cn } from "cn";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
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

const MAX_CHARACTERS = 40;

type Draft = { text: string; status: "typing" | "refused" | "saved" };

type NumberFieldProps = {
  ref?: RefObject<HTMLInputElement | null>;
  kind: keyof typeof kinds;
  look?: keyof typeof looks;
  label: string;
  value: number;
  onCommit: (value: number) => unknown;
  onClear?: () => unknown;
  onSelect?: () => void;
  maximum?: number;
  blankWhenZero?: boolean;
  commitsWhileTyping?: boolean;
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
  commitsWhileTyping = false,
  isEdited = false,
  className,
}: NumberFieldProps) {
  const { language, messages, format } = useLocalization();
  const id = useId();
  const ownRef = useRef<HTMLInputElement>(null);
  const input = ref ?? ownRef;
  const isPressThatFocuses = useRef(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lastValue, setLastValue] = useState(value);
  const isTyping = draft?.status === "typing";
  const isRefused = draft?.status === "refused";
  const { parse, stepsPerTyped, storedPerStep, formatter } = kinds[kind];
  const textOf = (stored: number) => (blankWhenZero && stored === 0 ? "" : format[formatter](stored));
  const shownText = draft?.text ?? textOf(value);

  const descriptions = [isEdited && `${id}-edited`, isRefused && `${id}-problem`].filter(Boolean);

  if (value !== lastValue) {
    setLastValue(value);
    if (!isTyping) setDraft(null);
  }

  useLayoutEffect(() => {
    if (!isTyping && document.activeElement === input.current) input.current?.select();
  }, [input, isTyping, shownText]);

  function read(text: string): number | null {
    if (text.trim() === "") return blankWhenZero ? 0 : null;
    const typed = parse(text, language);
    if (typed === null) return null;
    const stored = Math.round(typed * stepsPerTyped) * storedPerStep;
    return stored <= maximum ? stored : null;
  }

  function type(text: string) {
    setDraft({ text, status: "typing" });
    const typedValue = read(text);
    if (commitsWhileTyping && typedValue !== null && typedValue !== value) onCommit(typedValue);
  }

  async function commit() {
    if (!draft || !isTyping) return;
    const isErased = draft.text.trim() === "" && onClear !== undefined;
    const typedValue = isErased ? null : read(draft.text);
    if (!isErased && typedValue === null) {
      setDraft({ text: draft.text, status: "refused" });
      return;
    }
    if (typedValue === value) {
      setDraft(null);
      return;
    }
    const saved: Draft = { text: typedValue === null ? "" : textOf(typedValue), status: "saved" };
    setDraft(saved);
    const [result] = await Promise.allSettled([typedValue === null ? onClear?.() : onCommit(typedValue)]);
    const showsWhatWasSaved = typedValue !== null && result.status === "fulfilled";
    if (!showsWhatWasSaved) setDraft((current) => (current === saved ? null : current));
  }

  const commitBeforeLeaving = useEffectEvent(() => void commit());
  useEffect(() => () => commitBeforeLeaving(), []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void commit();
    }
    if (event.key === "Escape") setDraft(null);
  }

  return (
    <span
      className={cn(
        "group/field relative block focus-within:z-6",
        look === "box" && "w-28",
        look !== "box" &&
          isEdited &&
          "after:pointer-events-none after:absolute after:top-0 after:right-0 after:border-[3.5px] after:border-transparent after:border-t-ink after:border-r-ink",
        className,
      )}
    >
      <input
        ref={input}
        type="text"
        aria-label={label}
        aria-invalid={isRefused}
        aria-describedby={descriptions.length > 0 ? descriptions.join(" ") : undefined}
        inputMode={kind === "units" ? "numeric" : "decimal"}
        autoComplete="off"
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
      {isEdited && (
        <span id={`${id}-edited`} className="sr-only">
          {messages.edited}
        </span>
      )}
      {isRefused && (
        <span
          role="alert"
          className={cn(
            "pointer-events-none absolute top-full right-0 z-5 mt-2 w-58 animate-appear rounded-control bg-ink px-3 py-2 text-left text-note font-medium text-white not-group-focus-within/field:opacity-0 shadow-hint",
            look !== "box" && "[td:nth-child(2)_&]:right-auto [td:nth-child(2)_&]:left-0",
          )}
        >
          <span className="sr-only">{label}: </span>
          <span id={`${id}-problem`}>{messages.numberProblems[kind](textOf(maximum))}</span>
        </span>
      )}
    </span>
  );
}
