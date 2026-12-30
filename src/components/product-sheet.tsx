import type { ReactNode } from "react";
import type { Product } from "@/domain/catalog";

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

const LONGEST_FULL_SIZE_UNITS = 99_999;

export function totalTextStyle(productTotals: { units: number }[]): string {
  return productTotals.some(({ units }) => units > LONGEST_FULL_SIZE_UNITS)
    ? "text-note font-semibold roomy:text-section"
    : "text-figure font-semibold roomy:text-result";
}
