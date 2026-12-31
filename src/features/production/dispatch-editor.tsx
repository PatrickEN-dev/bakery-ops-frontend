import { EditorPanel } from "@/components/side-panel/editor-panel";
import { QuantityRow } from "@/components/side-panel/quantity-row";
import { UnitsTotal } from "@/components/side-panel/units-total";
import { usePanel } from "@/components/side-panel/use-panel";
import type { Product } from "@/domain/catalog";
import { MAX_UNITS, quantitiesBeyond, totalUnits, type ProductQuantity } from "@/domain/production-run";
import { describeQuantities } from "@/i18n/describe-quantities";
import { useLocalization } from "@/i18n/localization-provider";
import type { CountedRow } from "./counted-numbers";
import type { DispatchLine } from "./dispatch-lines";

type DispatchEditorProps = {
  title: string;
  lines: DispatchLine[];
  nameOf: (line: DispatchLine) => string;
  products: Product[];
  produced?: ProductQuantity;
  onSaved: (rows: CountedRow[]) => void;
};

export function DispatchEditor({ title, lines, nameOf, products, produced, onSaved }: DispatchEditorProps) {
  const localization = useLocalization();
  const { messages, format } = localization;
  const text = messages.production;
  const { changes, change } = usePanel();
  const unitsOf = ({ key, units }: DispatchLine) => changes[key] ?? units;
  const quantities = lines.map((line) => ({ productId: line.product.id, units: unitsOf(line) }));
  const missing = produced ? quantitiesBeyond(quantities, [produced]) : [];
  return (
    <EditorPanel
      title={title}
      description={produced && text.madeUnits(format.units(produced.units))}
      saveLabel={text.useNumbers}
      warning={
        missing.length > 0
          ? text.missingUnits(totalUnits(missing), describeQuantities(localization, missing, products))
          : undefined
      }
      onSave={async () =>
        onSaved(lines.map((line) => ({ key: line.key, counted: unitsOf(line), expected: line.order.units })))
      }
    >
      <UnitsTotal quantities={quantities} products={products} />
      <ul className="grid gap-1.5">
        {lines
          .filter(({ order }) => order.units > 0)
          .map((line) => {
            const units = unitsOf(line);
            const { order, product, customer } = line;
            const isEdited = units !== order.units;
            return (
              <QuantityRow
                key={line.key}
                name={nameOf(line)}
                note={isEdited ? text.orderedUnits(format.units(order.units)) : undefined}
                label={text.dispatchedLabel(product.name, customer.shortName)}
                value={units}
                step={product.orderStep}
                maximum={MAX_UNITS}
                isEdited={isEdited}
                onChange={(typed, isRefused) => change(line.key, typed, line.units, isRefused)}
              />
            );
          })}
      </ul>
    </EditorPanel>
  );
}
