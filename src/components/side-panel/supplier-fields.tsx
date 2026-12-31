import { MAX_LEAD_DAYS, type Supplier } from "@/domain/catalog";
import { MAX_ITEM_NAME_LENGTH } from "@/domain/catalog-problems";
import { useLocalization } from "@/i18n/localization-provider";
import { ChoiceField } from "../choice-field";
import { TextField } from "../text-field";
import { NumberRow } from "./number-row";

type SupplierFieldsProps = {
  label: string;
  suppliers: readonly Supplier[];
  newId: string;
  supplier: Supplier;
  savedId?: string;
  saved?: Supplier;
  nameHint?: string;
  isNaming: boolean;
  startsFocused?: boolean;
  problemOf: (field: "name" | "days") => string | undefined;
  onChoose: (id: string) => void;
  onNameChange: (name: string) => void;
  onDaysChange: (days: number, isRefused?: boolean) => void;
};

export function SupplierFields({
  label,
  suppliers,
  newId,
  supplier,
  savedId,
  saved,
  nameHint,
  isNaming,
  startsFocused,
  problemOf,
  onChoose,
  onNameChange,
  onDaysChange,
}: SupplierFieldsProps) {
  const { messages, format } = useLocalization();
  const text = messages.supplierForm;
  return (
    <>
      <ChoiceField
        label={label}
        options={[
          ...suppliers.map(({ id, name }) => ({ value: id, label: name || text.newSupplier })),
          { value: newId, label: text.newSupplier },
        ]}
        value={supplier.id}
        autoFocus={startsFocused}
        isEdited={savedId !== undefined && supplier.id !== savedId}
        onChange={onChoose}
      />
      {(isNaming || saved) && (
        <TextField
          label={text.name}
          value={supplier.name}
          maxLength={MAX_ITEM_NAME_LENGTH}
          autoFocus={isNaming}
          isEdited={saved && supplier.name !== saved.name}
          hint={nameHint}
          problem={problemOf("name")}
          onChange={onNameChange}
        />
      )}
      {(isNaming || saved) && (
        <NumberRow
          kind="days"
          name={text.days}
          label={text.days}
          value={supplier.leadDays}
          savedValue={saved?.leadDays}
          savedText={saved && format.units(saved.leadDays)}
          maximum={MAX_LEAD_DAYS}
          problem={problemOf("days")}
          onChange={onDaysChange}
        />
      )}
    </>
  );
}
