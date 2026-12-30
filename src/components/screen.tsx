import type { ReactNode } from "react";
import { BrowserOnly } from "./browser-only";

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="@container pb-16">
      <h1 className="px-4 pt-4 text-title-compact font-bold sheet:px-8 sheet:pt-6 sheet:text-title">{title}</h1>
      <BrowserOnly>{children}</BrowserOnly>
    </main>
  );
}
