import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { errorCodeOf } from "@/api/api-error";
import { bakeryApi } from "@/api/client";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { ShowAllButton } from "@/components/show-all-button";
import { RemoveButton } from "@/components/side-panel/remove-button";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Customer } from "@/domain/catalog";
import { isCustomerUsed, type CatalogUse } from "@/domain/catalog-change";
import type { NameProblem } from "@/domain/catalog-problems";
import { hasSales } from "@/domain/history";
import { useLocalization } from "@/i18n/localization-provider";
import { CustomerFields } from "./customer-fields";

type CustomerSettingsProps = {
  saved: Customer;
  edited: Customer;
  problem: NameProblem | null;
  use: CatalogUse;
  onDeleted: (change: SavedCatalogChange) => void;
};

export function CustomerSettings({ saved, edited, problem, use, onDeleted }: CustomerSettingsProps) {
  const text = useLocalization().messages.customerForm;
  const [isOpen, setIsOpen] = useState(false);
  const isShown = isOpen || problem !== null;
  return (
    <div className="mt-4 border-t border-line-soft py-1">
      <ShowAllButton isOpen={isShown} label={text.nameAndKind} onToggle={() => setIsOpen(!isOpen)} />
      {isShown && (
        <>
          <CustomerFields saved={saved} edited={edited} problem={problem} />
          <DeleteCustomer customer={saved} use={use} onDeleted={onDeleted} />
        </>
      )}
    </div>
  );
}

type DeleteCustomerProps = { customer: Customer; use: CatalogUse; onDeleted: (change: SavedCatalogChange) => void };

function DeleteCustomer({ customer, use, onDeleted }: DeleteCustomerProps) {
  const { language, messages } = useLocalization();
  const text = messages.customerForm;
  const { finish } = usePanel();
  const deletion = useMutation({
    mutationFn: async () => {
      const { productionDate } = use.run;
      const change = await bakeryApi.changeCatalog({
        productionDate,
        language,
        customer: { before: customer, after: null },
      });
      onDeleted({ text: text.deleted(customer.name), change });
    },
    meta: { showsOwnError: true },
    onSuccess: finish,
  });

  if (hasSales(use.history, customer.id)) return null;
  if (isCustomerUsed(use, customer.id)) return <p className="pb-2 text-soft">{text.inUse}</p>;
  return (
    <>
      <RemoveButton label={text.delete} isRemoving={deletion.isPending} onRemove={deletion.mutate} />
      <p role="status" className="font-medium text-alert empty:hidden">
        {deletion.error && messages.errors[errorCodeOf(deletion.error)]}
      </p>
    </>
  );
}
