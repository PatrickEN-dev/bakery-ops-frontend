import type { ReactNode } from "react";
import { BrowserOnly } from "./browser-only";
import { ScreenTitle } from "./screen-title";

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="@container pb-16">
      <ScreenTitle className="px-4 pt-4 sheet:px-8 sheet:pt-6">{title}</ScreenTitle>
      <BrowserOnly>{children}</BrowserOnly>
    </main>
  );
}
