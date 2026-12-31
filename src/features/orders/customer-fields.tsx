import { ChoiceField } from "@/components/choice-field";
import { usePanel } from "@/components/side-panel/use-panel";
import { TextField } from "@/components/text-field";
import { REGULAR_SEGMENTS, type Customer } from "@/domain/catalog";
import { MAX_ADDRESS_LENGTH, MAX_ITEM_NAME_LENGTH, type NameProblem } from "@/domain/catalog-problems";
import { useLocalization } from "@/i18n/localization-provider";
import { customerFields } from "./customer-draft";

type CustomerFieldsProps = { saved: Customer; edited: Customer; isNew?: boolean; problem: NameProblem | null };

export function CustomerFields({ saved, edited, isNew = false, problem }: CustomerFieldsProps) {
  const { messages } = useLocalization();
  const text = messages.customerForm;
  const { texts, changeText } = usePanel();
  const name = texts[customerFields.name] ?? saved.name;
  const savedAddress = saved.address ?? "";
  const address = texts[customerFields.address] ?? savedAddress;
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
      <TextField
        label={messages.orderPlanning.address}
        value={address}
        maxLength={MAX_ADDRESS_LENGTH}
        isEdited={!isNew && address !== savedAddress}
        onChange={(typed) => changeText(customerFields.address, typed, savedAddress)}
      />
    </div>
  );
}
