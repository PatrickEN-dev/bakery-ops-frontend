import { useId } from "react";
import { Panel } from "@/components/panel";
import { Path } from "@/components/path";
import type { DeliveryRecord } from "@/domain/history";
import { periodPath } from "@/domain/losses";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";

const HUNDRED_REAIS_IN_CENTS = 100 * CENTS_PER_REAL;

export function LossPath({ records }: { records: DeliveryRecord[] }) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const titleId = useId();
  const path = periodPath(records);
  const sold = format.wholePrice(path.soldRate * HUNDRED_REAIS_IN_CENTS);
  return (
    <Panel aria-labelledby={titleId} className="px-4 pt-4 pb-5 sheet:px-6 sheet:pt-5 wide:col-span-2">
      <h2 id={titleId} className="mb-4 text-section font-semibold text-balance">
        {text.soldOfEachHundred(format.wholePrice(HUNDRED_REAIS_IN_CENTS), sold)}
      </h2>
      <Path
        label={text.path}
        parts={[
          { kind: "stage", label: text.produced, value: format.wholePrice(path.producedCents) },
          { kind: "loss", label: text.lostInTheBakery, value: format.wholePrice(path.leftInTheBakeryCents) },
          { kind: "stage", label: text.delivered, value: format.wholePrice(path.deliveredCents) },
          { kind: "loss", label: text.leftWithCustomers, value: format.wholePrice(path.leftWithCustomersCents) },
          { kind: "stage", label: text.sold, value: format.wholePrice(path.soldCents) },
        ]}
      />
    </Panel>
  );
}
