import { useState } from "react";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";

type CopyOrderProps = { order: string; descriptionId: string; className?: string };

type CopyResult = { order: string; isCopied: boolean };

export function CopyOrder({ order, descriptionId, className }: CopyOrderProps) {
  const text = useLocalization().messages.inventory;
  const [lastResult, setLastResult] = useState<CopyResult | null>(null);
  const result = lastResult?.order === order ? lastResult : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(order);
      setLastResult({ order, isCopied: true });
    } catch {
      setLastResult({ order, isCopied: false });
    }
  }

  return (
    <>
      <Button variant="link" aria-describedby={descriptionId} onClick={copy} className={className}>
        {result?.isCopied ? text.orderCopied : text.copyOrder}
      </Button>
      <p role="status" className="basis-full empty:hidden has-[>.sr-only]:absolute">
        {result?.isCopied && <span className="sr-only">{text.orderCopied}</span>}
        {result && !result.isCopied && text.copyRefused}
      </p>
    </>
  );
}
