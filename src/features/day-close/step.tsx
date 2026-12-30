import { cn } from "cn";
import type { ReactNode, Ref } from "react";
import { useLocalization } from "@/i18n/localization-provider";

type StepProps = {
  title: string;
  instruction: string;
  isCurrent: boolean;
  result: string | undefined;
  headingRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
};

export function Step({ title, instruction, isCurrent, result, headingRef, children }: StepProps) {
  const { messages } = useLocalization();
  const isWaiting = !isCurrent && result === undefined;
  return (
    <li aria-current={isCurrent ? "step" : undefined}>
      <div
        className={cn(
          "px-4 sheet:px-8",
          isCurrent ? "bg-yolk py-4" : "flex min-h-14 flex-wrap items-center gap-x-6 py-2",
        )}
      >
        <h2
          ref={isCurrent ? headingRef : undefined}
          tabIndex={-1}
          className={cn(isCurrent ? "text-section font-bold" : "w-32 text-product font-semibold")}
        >
          {title}
        </h2>
        <p className={cn(isCurrent && "mt-1 max-w-140", isWaiting && "text-ink-soft")}>
          {isCurrent ? instruction : (result ?? messages.dayClose.waiting)}
        </p>
      </div>
      {isCurrent && <div className="px-4 pt-2 pb-8 sheet:px-8">{children}</div>}
    </li>
  );
}
