import { useState } from "react";
import { Button } from "@/components/button";
import { lastSigner } from "@/components/signer";
import { useLocalization } from "@/i18n/localization-provider";

type SignerSuggestionProps = { signer: string; onTake: (name: string) => void };

export function SignerSuggestion({ signer, onTake }: SignerSuggestionProps) {
  const text = useLocalization().messages.doughRoom;
  const [suggested] = useState(lastSigner);
  if (signer !== "" || suggested === "") return null;
  return (
    <Button
      variant="quiet"
      onClick={({ currentTarget }) => {
        currentTarget.parentElement?.focus();
        onTake(suggested);
      }}
      className="text-left"
    >
      {text.iAm(suggested)}
    </Button>
  );
}
