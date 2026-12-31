import { MAX_PERSON_NAME_LENGTH } from "@/domain/night-floor";
import { useLocalization } from "@/i18n/localization-provider";
import { SignerSuggestion } from "./signer-suggestion";

type SignatureFieldProps = { value: string; onChange: (name: string) => void };

export function SignatureField({ value, onChange }: SignatureFieldProps) {
  const { signature: text } = useLocalization().messages.shopFloor.nightRecords;
  return (
    <div tabIndex={-1} className="flex flex-wrap items-center gap-x-4 outline-none">
      <label className="flex min-h-11 min-w-60 flex-1 items-center gap-3 text-soft sheet:min-h-0 sheet:flex-none sheet:text-small">
        {text.label}
        <input
          value={value}
          maxLength={MAX_PERSON_NAME_LENGTH}
          placeholder={text.optional}
          autoComplete="off"
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          className="h-9 min-w-0 flex-1 rounded-control border border-field bg-white px-2.5 text-ink -outline-offset-1 placeholder:text-soft hover:border-ink focus:outline-2 focus:outline-accent sheet:w-44 sheet:flex-none"
        />
      </label>
      <SignerSuggestion signer={value} onTake={onChange} />
    </div>
  );
}
