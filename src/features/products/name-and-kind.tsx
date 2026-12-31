import { useId } from "react";
import { ChoiceField } from "@/components/choice-field";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { PRODUCT_KINDS, type Product } from "@/domain/catalog";
import { MAX_ITEM_NAME_LENGTH } from "@/domain/catalog-problems";
import { useLocalization } from "@/i18n/localization-provider";
import { productFields } from "./product-draft";

type NameAndKindProps = { saved: Product; edited: Product; isNew: boolean; problem?: string };

export function NameAndKind({ saved, edited, isNew, problem }: NameAndKindProps) {
  const text = useLocalization().messages.products;
  const { texts, changeText } = usePanel();
  const kindNoteId = useId();
  const name = texts[productFields.name] ?? saved.name;
  return (
    <div className="grid gap-3 pt-1 pb-3">
      <TextField
        label={text.name}
        value={name}
        maxLength={MAX_ITEM_NAME_LENGTH}
        isEdited={!isNew && name !== saved.name}
        problem={problem}
        onChange={(typed) => changeText(productFields.name, typed, saved.name)}
      />
      <div>
        <ChoiceField
          label={text.kind}
          options={PRODUCT_KINDS.map((kind) => ({ value: kind, label: text.kinds[kind] }))}
          value={edited.kind}
          isEdited={!isNew && edited.kind !== saved.kind}
          descriptionId={kindNoteId}
          onChange={(kind) => changeText(productFields.kind, kind, saved.kind)}
        />
        <p id={kindNoteId} className="mt-1 text-note text-soft">
          {text.kindNote}
        </p>
      </div>
    </div>
  );
}
