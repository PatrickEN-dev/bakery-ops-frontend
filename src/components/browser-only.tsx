"use client";

import { Suspense, use, type ReactNode } from "react";
import { browser } from "react-dom";
import { useLocalization } from "@/i18n/localization-provider";

export function BrowserOnly({ children }: { children: ReactNode }) {
  const { messages } = useLocalization();
  return (
    <Suspense
      fallback={
        <p role="status" className="min-h-screen px-4 text-soft sheet:px-0">
          {messages.shell.loading}
        </p>
      }
    >
      <InBrowser>{children}</InBrowser>
    </Suspense>
  );
}

function InBrowser({ children }: { children: ReactNode }) {
  use(browser("The demonstration data lives in this browser"));
  return children;
}
