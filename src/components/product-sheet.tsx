import type { ReactNode } from "react";
import type { Product } from "@/domain/catalog";
import { totalUnits } from "@/domain/production-run";

type ProductSheetProps = {
  label: string;
  columns: { product: Product; detail?: ReactNode }[];
  totalLabel?: string;
  summary: ReactNode;
  children: ReactNode;
};

export function ProductSheet({
  label,
  columns,
  totalLabel,
  summary,
  children,
}: ProductSheetProps) {
  return (
    <div className="@container/sheet">
      <table aria-label={label} className="product-sheet">
      <colgroup>
        <col className="customer-column" />
        {columns.map(({ product }) => (
          <col key={product.id} />
        ))}
        {totalLabel && <col className="total-column" />}
      </colgroup>
      <thead>
        <tr className="text-note *:h-16 *:align-bottom roomy:text-small">
          <td />
          {columns.map(({ product, detail }) => (
            <th key={product.id} scope="col" className="pl-1 leading-[1.0625rem] font-semibold">
              {product.name}
              {detail && <small className="block text-note font-normal text-soft">{detail}</small>}
            </th>
          ))}
          {totalLabel && (
            <th scope="col" className="font-semibold">
              {totalLabel}
            </th>
          )}
        </tr>
        {summary}
      </thead>
      {children}
    </table>
    </div>
  );
}

export function totalTextStyle(productTotals: { units: number }[]): string {
  const longest = Math.max(0, ...productTotals.map(({ units }) => units));
  if (totalUnits(productTotals) >= 100_000) return "text-note font-semibold roomy:text-section";
  if (longest >= 10_000) return "text-section font-semibold @[68rem]/sheet:text-result";
  return "text-figure font-semibold roomy:text-result";
}
