import type { ReactNode, Ref } from "react";

type AnswerProps = { period?: ReactNode; note?: ReactNode; titleRef?: Ref<HTMLHeadingElement>; children: string };

export function Answer({ period, note, titleRef, children }: AnswerProps) {
  return (
    <div className="px-1 sheet:px-0">
      {period && <p className="text-soft first-letter:uppercase">{period}</p>}
      <h2
        ref={titleRef}
        tabIndex={-1}
        className="mt-2 text-answer font-semibold text-balance outline-none sheet:mt-4 sheet:text-answer-wide"
      >
        {children}
      </h2>
      {note && <p className="mt-1 max-w-160 text-soft sheet:mt-1.5 sheet:text-section">{note}</p>}
    </div>
  );
}
