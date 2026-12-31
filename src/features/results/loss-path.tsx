import { useId } from "react";
import { Panel } from "@/components/panel";
import { Path } from "@/components/path";
import type { DeliveryRecord } from "@/domain/history";
import { periodPath, periodUnits } from "@/domain/losses";
import type { AboveRecipes } from "@/domain/night-results";
import { CENTS_PER_REAL } from "@/domain/units";
import { useLocalization } from "@/i18n/localization-provider";
import { AboveRecipesRow } from "./above-recipes";

const HUNDRED_REAIS_IN_CENTS = 100 * CENTS_PER_REAL;

type LossPathProps = { records: DeliveryRecord[]; above: AboveRecipes; counting: string | null };

export function LossPath({ records, above, counting }: LossPathProps) {
  const { messages, format } = useLocalization();
  const text = messages.results;
  const titleId = useId();
  const path = periodPath(records);
  const units = periodUnits(records);
  const describe = (count: number) => messages.unitCount(count, format.units(count));
  const sold = format.wholePrice(path.soldRate * HUNDRED_REAIS_IN_CENTS);
  return (
    <Panel aria-labelledby={titleId} className="px-4 pt-4 pb-5 sheet:px-6 sheet:pt-5 wide:col-span-2">
      <h2 id={titleId} className="mb-4 text-section font-semibold text-balance">
        {text.soldOfEachHundred(format.wholePrice(HUNDRED_REAIS_IN_CENTS), sold)}
      </h2>
      <Path
        label={text.path}
        parts={[
          {
            kind: "stage",
            label: text.produced,
            value: format.wholePrice(path.producedCents),
            details: [describe(units.producedUnits)],
          },
          {
            kind: "loss",
            label: text.lostInTheBakery,
            value: format.wholePrice(path.leftInTheBakeryCents),
            details: [
              describe(units.leftInTheBakeryUnits),
              messages.closedNights.shareOfMade(format.percent(units.leftInTheBakeryRate)),
            ],
          },
          {
            kind: "stage",
            label: text.delivered,
            value: format.wholePrice(path.deliveredCents),
            details: [describe(units.deliveredUnits)],
          },
          {
            kind: "loss",
            label: text.leftWithCustomers,
            value: format.wholePrice(path.leftWithCustomersCents),
            details: [describe(units.leftWithCustomersUnits)],
          },
          {
            kind: "stage",
            label: text.sold,
            value: format.wholePrice(path.soldCents),
            details: [describe(units.soldUnits)],
          },
        ]}
      />
      <AboveRecipesRow above={above} counting={counting} />
    </Panel>
  );
}
