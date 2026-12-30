"use client";

import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { restartDemo } from "@/api/demo/demo-api";
import { Button } from "@/components/button";
import { screenFrame } from "@/components/screen";
import { ScreenTitle } from "@/components/screen-title";
import { useLocalization } from "@/i18n/localization-provider";

export default function ScreenError({ retry }: { retry: () => void }) {
  const { messages } = useLocalization();
  const { reset } = useQueryErrorResetBoundary();
  return (
    <main className={screenFrame}>
      <ScreenTitle>{messages.failure.title}</ScreenTitle>
      <p className="mt-2 px-4 text-soft sheet:px-0">{messages.failure.description}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sheet:px-0">
        <Button
          onClick={() => {
            reset();
            retry();
          }}
        >
          {messages.failure.retry}
        </Button>
        <Button variant="link" onClick={restartDemo}>
          {messages.shell.restore}
        </Button>
      </div>
    </main>
  );
}
