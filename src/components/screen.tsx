import type { ReactNode } from "react";
import { BrowserOnly } from "./browser-only";
import { ScreenTitle } from "./screen-title";

export const screenFrame =
  "mx-auto min-w-0 max-w-376 px-3 pt-4 pb-24 sheet:px-6 sheet:pt-6 sheet:pb-12 wide:px-10 wide:pt-9";

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={screenFrame}>
      <ScreenTitle>{title}</ScreenTitle>
      <BrowserOnly>{children}</BrowserOnly>
    </main>
  );
}
