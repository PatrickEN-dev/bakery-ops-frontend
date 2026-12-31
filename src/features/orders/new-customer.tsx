import { useState } from "react";
import { bakeryApi } from "@/api/client";
import type { SavedCatalogChange } from "@/components/saved-catalog-notice";
import { EditorPanel } from "@/components/side-panel/editor-panel";
import { usePanel } from "@/components/side-panel/use-panel";
import { isRegular, type Catalog } from "@/domain/catalog";
import { problemOfCustomer } from "@/domain/catalog-problems";
import type { ProductionRun } from "@/domain/production-run";
import { useLocalization } from "@/i18n/localization-provider";
import { BLANK_CUSTOMER, withTexts } from "./customer-draft";
import { CustomerFields } from "./customer-fields";

type NewCustomerProps = {
  catalog: Pick<Catalog, "customers">;
  run: Pick<ProductionRun, "productionDate">;
  onSaved: (change: SavedCatalogChange) => void;
};

export function NewCustomer({ catalog, run, onSaved }: NewCustomerProps) {
  const { language, messages } = useLocalization();
  const text = messages.customerForm;
  const { texts } = usePanel();
  const [showsProblem, setShowsProblem] = useState(false);
  const customers = catalog.customers.filter(isRegular);
  const customer = withTexts(BLANK_CUSTOMER, texts, customers);

  async function save() {
    const { productionDate } = run;
    const change = await bakeryApi.changeCatalog({
      productionDate,
      language,
      customer: { before: null, after: customer },
    });
    onSaved({ text: text.created(customer.name), change });
    if (change.customer?.after) return { opens: change.customer.after.id };
  }

  return (
    <EditorPanel
      title={text.newCustomer}
      saveLabel={text.create}
      savesUnchanged
      onSubmit={() => setShowsProblem(true)}
      onSave={save}
    >
      <CustomerFields
        saved={BLANK_CUSTOMER}
        edited={customer}
        isNew
        problem={showsProblem ? problemOfCustomer(customer, customers) : null}
      />
    </EditorPanel>
  );
}
