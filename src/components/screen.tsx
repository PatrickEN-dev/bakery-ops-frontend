import type { ReactNode } from "react";
import { BrowserOnly } from "./browser-only";
import { ScreenTitle } from "./screen-title";

export const screenFrame =
  "min-w-0 max-w-376 pt-[max(0.75rem,env(safe-area-inset-top))] pb-24 sheet:px-6 sheet:pt-5 sheet:pb-12 wide:px-8 wide:pt-6";

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={screenFrame}>
      <ScreenTitle>{title}</ScreenTitle>
      <BrowserOnly>{children}</BrowserOnly>
    </main>
  );
}
