import type { ReactNode, Ref } from "react";

type AnswerProps = {
  period?: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
  children: string;
};

export function Answer({ period, note, action, titleRef, children }: AnswerProps) {
  const answer = (
    <div className="px-1 sheet:px-0">
      {period && <p className="text-soft first-letter:uppercase">{period}</p>}
      <h2
        ref={titleRef}
        tabIndex={-1}
        className="mt-2 text-answer text-balance outline-none first-letter:uppercase sheet:mt-4 sheet:text-answer-wide"
      >
        {children}
      </h2>
      {note && <p className="mt-1 max-w-160 text-soft sheet:mt-1.5 sheet:text-section">{note}</p>}
    </div>
  );
  if (!action) return answer;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sheet:flex-nowrap sheet:*:last:shrink-0">
      {answer}
      {action}
    </div>
  );
}
