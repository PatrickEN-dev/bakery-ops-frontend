import { Printer } from "lucide-react";
import { Button } from "@/components/button";
import { useLocalization } from "@/i18n/localization-provider";

export function PrintButton({ className }: { className?: string }) {
  const { messages } = useLocalization();
  return (
    <Button variant="quiet" onClick={() => window.print()} className={className}>
      <Printer aria-hidden="true" className="size-4" />
      {messages.shopFloor.routes.print}
    </Button>
  );
}
