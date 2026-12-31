import { buttonStyles } from "@/components/button";
import { GuardedLink } from "@/components/side-panel/guarded-link";
import { findById, type Catalog } from "@/domain/catalog";
import type { DeliveryRecord, Period } from "@/domain/history";
import { defectiveReturns, lossesByCustomer, summarizeLosses } from "@/domain/losses";
import { shareOf } from "@/domain/share";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import { BarList } from "./bar-list";
import { ChartFigure } from "./chart-figure";
import { LOSS_COLORS } from "./loss-colors";

type LossesByCustomerProps = { catalog: Catalog; records: DeliveryRecord[]; period: Period };

export function LossesByCustomer({ catalog, records, period }: LossesByCustomerProps) {
  const localization = useLocalization();
  const { language, messages, format } = localization;
  const text = messages.results;
  const nameOf = (customerId: string) => findById(catalog.customers, customerId).shortName;
  const customers = lossesByCustomer(records, catalog.customers)
    .filter(({ salesLossCents }) => salesLossCents > 0)
    .map((loss) => ({ ...loss, name: nameOf(loss.customerId) }));
  const [largest] = customers;
  const largestCents = largest?.salesLossCents ?? 0;
  const totalCents = summarizeLosses(records).salesLossCents;
  const defective = defectiveReturns(records, period);
  return (
    <ChartFigure
      className="wait-4"
      title={text.mostLeftCustomer(largest?.name ?? "", format.wholePercent(shareOf(largestCents, totalCents)))}
      note={text.customerLossNote}
      table={{
        columns: [text.customer, text.lost, text.unsold],
        rows: customers.map(({ customerId, name, salesLossRate, salesLossCents }) => ({
          id: customerId,
          cells: [name, format.price(salesLossCents), format.percent(salesLossRate)],
        })),
      }}
    >
      <BarList
        bars={customers.map(({ customerId, name, salesLossCents }) => ({
          id: customerId,
          name,
          value: format.wholePrice(salesLossCents),
          parts: [{ share: shareOf(salesLossCents, largestCents), color: LOSS_COLORS.customers }],
        }))}
      />
      {defective.items.length > 0 && (
        <p className="mt-4 text-small text-pretty text-soft">
          {messages.nightScores.returnedWithDefect(
            describeQuantities(localization, defective.items, catalog.products),
            format.list(defective.customerIds.map(nameOf)),
          )}
        </p>
      )}
      <GuardedLink
        href={`/${language}/orders/leftovers`}
        className={`${buttonStyles.link} -mb-3 mt-1 self-start text-small text-soft`}
      >
        {text.recordLeftovers}
      </GuardedLink>
    </ChartFigure>
  );
}
