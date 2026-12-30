import { cn } from "cn";
import { Check } from "lucide-react";
import type { Ref } from "react";
import { useLocalization } from "@/i18n/localization-provider";

export type Step = { title: string; instruction: string; result: string | undefined };

type StepListProps = { steps: Step[]; headingRef: Ref<HTMLHeadingElement> };

export function StepList({ steps, headingRef }: StepListProps) {
  const { messages } = useLocalization();
  const currentIndex = steps.findIndex(({ result }) => result === undefined);
  return (
    <ol className="max-sheet:px-4 sheet:max-wide:grid sheet:max-wide:grid-cols-3 sheet:max-wide:gap-6 wide:sticky wide:top-6">
      {steps.map(({ title, instruction, result }, index) => {
        const isDone = result !== undefined;
        const isCurrent = index === currentIndex;
        return (
          <li
            key={title}
            aria-current={isCurrent ? "step" : undefined}
            className="group relative grid grid-cols-[1.75rem_1fr] gap-3 pb-4 wide:pb-6"
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-8 bottom-1 left-[0.8125rem] w-0.5 group-last:hidden sheet:max-wide:hidden",
                isDone ? "bg-accent" : "bg-line",
              )}
            />
            <span
              aria-hidden="true"
              className={cn(
                "grid size-7 place-items-center rounded-full border-[1.5px] text-body font-semibold",
                isCurrent && "border-accent bg-accent text-white",
                isDone && "border-accent bg-white text-accent",
                !isCurrent && !isDone && "border-field bg-white text-soft",
              )}
            >
              {isDone ? <Check className="size-3.5 stroke-[2.75]" /> : index + 1}
            </span>
            <div>
              <h2
                ref={isCurrent ? headingRef : undefined}
                tabIndex={-1}
                className={cn(
                  "text-section leading-7 font-semibold outline-none",
                  !isCurrent && !isDone && "text-soft",
                )}
              >
                {title}
              </h2>
              <p className={cn(!isDone && "text-soft", !isDone && !isCurrent && "max-sheet:hidden")}>
                {isCurrent ? instruction : (result ?? messages.dayClose.waiting)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
