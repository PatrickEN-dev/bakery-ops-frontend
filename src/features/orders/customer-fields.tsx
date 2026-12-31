import { ChoiceField } from "@/components/choice-field";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { REGULAR_SEGMENTS, type Customer } from "@/domain/catalog";
import { MAX_ITEM_NAME_LENGTH, type NameProblem } from "@/domain/catalog-problems";
import { useLocalization } from "@/i18n/localization-provider";
import { customerFields } from "./customer-draft";

type CustomerFieldsProps = { saved: Customer; edited: Customer; isNew?: boolean; problem: NameProblem | null };

export function CustomerFields({ saved, edited, isNew = false, problem }: CustomerFieldsProps) {
  const text = useLocalization().messages.customerForm;
  const { texts, changeText } = usePanel();
  const name = texts[customerFields.name] ?? saved.name;
  return (
    <div className="grid gap-3 pt-1 pb-3">
      <TextField
        label={text.name}
        value={name}
        maxLength={MAX_ITEM_NAME_LENGTH}
        isEdited={!isNew && name !== saved.name}
        problem={problem ? text.problems[problem] : undefined}
        onChange={(typed) => changeText(customerFields.name, typed, saved.name)}
      />
      <ChoiceField
        label={text.kind}
        options={REGULAR_SEGMENTS.map((segment) => ({ value: segment, label: text.kinds[segment] }))}
        value={REGULAR_SEGMENTS.find((segment) => segment === edited.segment) ?? REGULAR_SEGMENTS[0]}
        isEdited={!isNew && edited.segment !== saved.segment}
        onChange={(segment) => changeText(customerFields.segment, segment, saved.segment)}
      />
    </div>
  );
}
