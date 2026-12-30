import { useId, type ReactNode } from "react";

type ActionCardProps = { title: string; description?: string; children: ReactNode };

export function ActionCard({ title, description, children }: ActionCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex items-center gap-4 rounded-panel bg-action p-4 text-white sheet:grid sheet:gap-5 sheet:p-6"
    >
      <div className="min-w-0 flex-1">
        <h3 id={titleId} className="font-semibold sheet:text-figure">
          {title}
        </h3>
        {description && <p className="text-note text-on-action sheet:mt-1 sheet:text-body">{description}</p>}
      </div>
      {children}
    </section>
  );
}
