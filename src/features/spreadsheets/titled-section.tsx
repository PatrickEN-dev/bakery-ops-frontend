import { useId, type ReactNode } from "react";

export function TitledSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="mb-2 px-1 text-section font-semibold sheet:px-0">
        {title}
      </h3>
      {children}
    </section>
  );
}
